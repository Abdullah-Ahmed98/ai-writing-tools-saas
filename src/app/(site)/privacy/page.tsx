import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — WriteWell",
  description: "How WriteWell handles your data, submitted text, and provider integrations.",
  alternates: { canonical: "https://ai-writing-saas-ecru.vercel.app/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Privacy Policy</h1>
      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Last updated: {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>

      <div className="prose prose-zinc mt-6 max-w-none dark:prose-invert">
        <h2>What we collect</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Account information (email address, session) when you sign up or sign in.</li>
          <li>Tool inputs you submit (writing topics, text to rephrase, text to scan).</li>
          <li>Usage metadata (tool used, timestamps, token counts) to enforce fair-use limits.</li>
        </ul>

        <h2>Where your text goes</h2>
        <p>
          When you use the AI Content Writer or AI Rephraser, your text is sent to our AI model provider to generate the result.
          When you use the Plagiarism Checker, your text is sent to an external originality service to perform the scan. These
          providers process your text solely to return a result and do not receive your account details.
        </p>
        <p>
          We do not use submitted text to train models or sell it. Your personal account data is stored securely. Authenticated users
          can view and delete their own history from the dashboard.
        </p>

        <h2>Credentials and secrets</h2>
        <p>
          Provider API credentials are managed by the site administrator, encrypted at rest, and never exposed to your browser or in
          public responses.
        </p>

        <h2>Your rights</h2>
        <p>
          You may access or delete the data associated with your account through the dashboard, or by contacting us. We do not log
          submitted text at scale beyond what is required to produce and, at your choice, store results.
        </p>
      </div>
    </div>
  );
}
