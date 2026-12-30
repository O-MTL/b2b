import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifyPayPalWebhookFromRequest } from "@/lib/paypal";
import { createPayment, createWebhookEvent, getOrder } from "@/lib/api";
import { notifyOrderPaid } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();

    // Verify webhook signature BEFORE parsing/acting on payload
    const isValid = await verifyPayPalWebhookFromRequest(request, body);
    if (!isValid) {
      console.warn("Invalid PayPal webhook signature");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    let event: {
      id?: string;
      event_type?: string;
      resource?: Record<string, unknown>;
    };
    try {
      event = JSON.parse(body);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    if (!event.event_type) {
      return NextResponse.json({ error: "Missing event_type" }, { status: 400 });
    }

    const supabase = await createServiceClient();

    // Store webhook event
    await createWebhookEvent(
      event.event_type,
      event as Record<string, unknown>,
      "paypal",
      event.id
    );

    switch (event.event_type) {
      case "PAYMENT.CAPTURE.COMPLETED": {
        const capture = (event.resource || {}) as {
          id?: string;
          custom_id?: string;
          amount?: { value?: string; currency_code?: string };
          supplementary_data?: { related_ids?: { order_id?: string } };
          seller_receivable_breakdown?: { paypal_fee?: { value?: string } };
        };
        const customId = capture.custom_id || capture.supplementary_data?.related_ids?.order_id;

        if (customId && capture.id) {
          const { data: order } = await supabase
            .from("orders")
            .select("*")
            .eq("payment_reference", customId)
            .maybeSingle();

          if (order && order.payment_status !== "paid") {
            const amount = Number(capture.amount?.value);
            const currencyCode = capture.amount?.currency_code;

            if (
              !Number.isFinite(amount) ||
              Math.abs(amount - Number(order.total_amount)) > 0.01 ||
              (currencyCode && currencyCode !== order.currency)
            ) {
              console.warn("PayPal webhook amount/currency mismatch for order:", order.id);
              return NextResponse.json({ received: true, ignored: "amount_mismatch" });
            }

            const feeAmount = capture.seller_receivable_breakdown?.paypal_fee?.value
              ? Number(capture.seller_receivable_breakdown.paypal_fee.value)
              : 0;

            await createPayment(
              order.id,
              capture.id,
              event as Record<string, unknown>,
              amount,
              feeAmount
            );

            await supabase
              .from("orders")
              .update({
                status: "approved",
                payment_status: "paid",
                paid_at: new Date().toISOString(),
              })
              .eq("id", order.id);

            const paidOrder = await getOrder(order.id);
            if (paidOrder) {
              void notifyOrderPaid(paidOrder).catch((err) =>
                console.error("PayPal webhook payment notification failed:", err)
              );
            }

            await createWebhookEvent(
              "order.paid",
              {
                order_id: order.id,
                order_number: order.order_number,
                amount,
                currency: order.currency,
                payment_method: "paypal",
                paypal_capture_id: capture.id,
                company_id: order.company_id,
              },
              "paypal",
              capture.id
            );
          }
        }
        break;
      }

      case "PAYMENT.CAPTURE.REFUNDED": {
        const refund = (event.resource || {}) as {
          parent_capture?: string;
          amount?: { value?: string };
        };
        const captureId = refund.parent_capture;

        if (captureId) {
          const { data: payment } = await supabase
            .from("payments")
            .select("id, order_id")
            .eq("provider_payment_id", captureId)
            .maybeSingle();

          if (payment) {
            const refundAmount = Number(refund.amount?.value || 0);
            await supabase
              .from("payments")
              .update({
                status: "refunded",
                refunded_at: new Date().toISOString(),
                refunded_amount: refundAmount,
              })
              .eq("id", payment.id);

            await supabase
              .from("orders")
              .update({ payment_status: "refunded" })
              .eq("id", payment.order_id);
          }
        }
        break;
      }

      case "CUSTOMER.DISPUTE.CREATED": {
        console.log("PayPal dispute created:", (event.resource as { id?: string })?.id);
        break;
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("PayPal webhook error:", error);
    return NextResponse.json(
      { error: "Error procesando webhook" },
      { status: 500 }
    );
  }
}
