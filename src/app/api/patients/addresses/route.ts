import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getModules } from "@/lib/modules";
import { savedAddresses } from "@/lib/repos/patients";

/**
 * GET /api/patients/addresses — the addresses already saved, most used first,
 * for the Address box to offer. Addresses only: nothing says whose they are.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ ok: false, userMessage: "Please sign in." }, { status: 401 });
  }
  const modules = await getModules();
  if (!modules.clinic && !modules.lab) return NextResponse.json({ ok: false }, { status: 404 });
  return NextResponse.json({ ok: true, addresses: await savedAddresses() });
}
