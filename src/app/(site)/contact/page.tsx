import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact — WriteWell",
  description: "Get in touch with the WriteWell team.",
  alternates: { canonical: "https://ai-writing-saas-ecru.vercel.app/contact" },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Contact</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Questions, feedback, or partnership requests — reach out below.
      </p>

      <div className="mt-8 space-y-4">
        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">Email</label>
          <a href="mailto:writewell00@gmail.com" className="mt-1 inline-block text-indigo-600 hover:underline dark:text-indigo-400">
            writewell00@gmail.com
          </a>
        </div>
        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">Response time</label>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">We typically respond within 1–2 business days.</p>
        </div>
      </div>
    </div>
  );
}
