import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";

export async function GET() {
  try {
    await adminDb().collection("projects").limit(1).get();

    return NextResponse.json({
      success: true,
      message: "Firestore connected successfully",
    });
  } catch (error) {
    console.error("Firestore connection failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Firestore connection failed",
      },
      { status: 500 }
    );
  }
}
