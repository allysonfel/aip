import { NextResponse } from "next/server";
import { adminAtual } from "@/lib/leads/adminSessao";
import { naoVistos } from "@/lib/leads/db";

export async function GET() {
  if (!(await adminAtual())) return NextResponse.json({ erro: "Entre de novo." }, { status: 401 });
  const r = await naoVistos();
  return NextResponse.json(r, { headers: { "Cache-Control": "no-store" } });
}
