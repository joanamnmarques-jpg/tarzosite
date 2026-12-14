import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PrivacyPolicyContent from "@/components/PrivacyPolicyContent";

const PrivacyPolicy = () => (
  <div className="min-h-screen bg-background">
    <Header />
    <main className="container mx-auto px-4 py-20">
      <Link to="/" className="text-sm text-primary underline underline-offset-4">
        ← Voltar ao site
      </Link>
      <h1 className="mt-6 font-display text-4xl text-foreground">Política de Privacidade</h1>
      <div className="mt-8 max-w-3xl">
        <PrivacyPolicyContent />
      </div>
    </main>
    <Footer />
  </div>
);

export default PrivacyPolicy;
