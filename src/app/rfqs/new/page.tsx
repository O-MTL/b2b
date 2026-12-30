import { Header } from "@/components/layout/header";
import { NewRFQForm } from "@/components/rfqs/new-rfq-form";

export default function NewRFQPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto max-w-3xl px-4 py-8">
        <NewRFQForm />
      </main>
    </div>
  );
}
