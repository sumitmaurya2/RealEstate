import { buildMetadata } from "@/lib/seo";
import { getPublicTenant } from "@/lib/tenant";
import { PrivacyRequestForm } from "@/components/privacy/privacy-request-form";

export async function generateMetadata() {
  return buildMetadata("Privacy policy", "How information submitted through this website is handled.");
}

export default async function PrivacyPage() {
  const tenant = await getPublicTenant();
  const business = tenant?.name || "the business";
  return (
    <article className="container-shell max-w-4xl section-pad">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">Legal information</p>
      <h1 className="mt-3 font-display text-4xl font-semibold text-ink">Privacy policy</h1>
      <p className="mt-4 text-sm text-muted">Draft template · This page must be reviewed and completed by the business before production use.</p>
      <div className="prose-copy mt-10">
        <p>This page describes how {business} may handle information submitted through this website. The business must review this draft, confirm its practices and replace any incomplete information before publishing.</p>
        <h2>Information you provide</h2>
        <p>When you submit an enquiry or privacy request, the website may collect your name, phone number, email address, the property you are asking about and the message you choose to send. Do not submit passwords, payment details or other unnecessary sensitive information through these forms.</p>
        <h2>How information may be used</h2>
        <p>Information submitted through this website is used to receive and respond to your enquiry, provide information about a property you asked about, arrange follow-up contact where appropriate and review privacy requests.</p>
        <h2>Sharing and service providers</h2>
        <p>The business should identify the service providers that process website, hosting, database, email, AI and communication information, and describe any sharing that takes place. This section must be completed to reflect the actual providers and configuration.</p>
        <h2>Retention and security</h2>
        <p>The business should define how long enquiry information is retained and how access, export, correction and deletion requests are handled. Reasonable technical and organizational safeguards should be used, but no internet transmission or storage system can be guaranteed to be completely secure.</p>
        <h2>Your choices and requests</h2>
        <p>You may use the form below to ask about, access, export, correct or request deletion of personal information. The business may contact you to verify your identity before processing a request. Submitting a request does not automatically export or delete records.</p>
        <h2>Cookies and analytics</h2>
        <p>Any cookies, analytics tools or advertising technologies must be disclosed here, including their purpose and how visitors can manage applicable choices. This template does not assert that any particular analytics or advertising tool is enabled.</p>
        <h2>Contact</h2>
        <p>For privacy questions, contact {business} using the details on the <a href="/contact">Contact page</a>.</p>
      </div>
      <section className="mt-14 rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Your privacy choices</p>
        <h2 className="mt-2 font-display text-2xl font-semibold text-ink">Submit a privacy request</h2>
        <p className="mt-2 mb-6 text-sm leading-6 text-muted">Choose the type of request and provide an email address where the business can contact you for identity verification.</p>
        <PrivacyRequestForm />
      </section>
    </article>
  );
}
