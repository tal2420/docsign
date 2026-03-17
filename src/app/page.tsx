"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Link from "next/link";

export default function Home() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session) router.replace("/dashboard");
  }, [session, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-white">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-blue-600">DocSign</h1>
          <div className="flex gap-3">
            <Link
              href="/login"
              className="px-4 py-2 text-gray-700 hover:text-gray-900"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <h2 className="text-5xl font-bold text-gray-900 mb-6">
            Sign documents online, effortlessly
          </h2>
          <p className="text-xl text-gray-600 mb-8">
            Upload PDFs, place signature fields, invite signers, and collect
            legally-binding signatures — all from your browser.
          </p>
          <Link
            href="/register"
            className="inline-block px-8 py-3 bg-blue-600 text-white text-lg rounded-lg hover:bg-blue-700 transition"
          >
            Start Signing for Free
          </Link>
          <div className="mt-16 grid grid-cols-3 gap-8 text-left">
            <div>
              <div className="text-3xl mb-2">1</div>
              <h3 className="font-semibold text-lg mb-1">Upload</h3>
              <p className="text-gray-600">Upload your PDF document to get started.</p>
            </div>
            <div>
              <div className="text-3xl mb-2">2</div>
              <h3 className="font-semibold text-lg mb-1">Prepare</h3>
              <p className="text-gray-600">Place signature fields and assign signers.</p>
            </div>
            <div>
              <div className="text-3xl mb-2">3</div>
              <h3 className="font-semibold text-lg mb-1">Sign</h3>
              <p className="text-gray-600">Signers draw their signature right in the browser.</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
