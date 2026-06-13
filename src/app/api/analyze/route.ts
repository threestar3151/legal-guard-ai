import { NextResponse } from "next/server";
import { analyzeFileWithGemini } from "@/lib/gemini";

// Route Handler 설정 (용량 증가 및 타임아웃 대응)
export const maxDuration = 300; // Vercel Pro 기준 최대 5분 (음성 분석은 시간이 걸릴 수 있음)

export async function POST(req: Request) {
  try {
    // 요청 헤더에서 개인 Gemini API Key 획득
    const apiKey = req.headers.get("x-gemini-key");
    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API Key가 누락되었습니다. 설정 화면에서 API Key를 먼저 입력해 주세요." },
        { status: 400 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const useSearchStr = formData.get("useSearch") as string | null;
    const modelNameStr = formData.get("modelName") as string | null;

    if (!file) {
      return NextResponse.json(
        { error: "분석할 파일이 업로드되지 않았습니다." },
        { status: 400 }
      );
    }

    const useSearch = useSearchStr === "true";
    let modelName = modelNameStr || "gemini-2.5-flash";

    // 구형 모델(1.5 버전) 요청 수신 시, 자동으로 활성화가 검증된 신형 모델(2.5 버전)로 마이그레이션 맵핑
    if (modelName === "gemini-1.5-flash" || modelName === "gemini-1.5-flash-latest") {
      modelName = "gemini-2.5-flash";
    } else if (modelName === "gemini-1.5-pro" || modelName === "gemini-1.5-pro-latest") {
      modelName = "gemini-2.5-pro";
    }

    // 파일 데이터를 Buffer로 변환
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 4.8분(288초) 강제 타임아웃 프로미스 생성
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("TIMEOUT_LIMIT_EXCEEDED")), 288 * 1000)
    );

    // Gemini API 호출을 통한 법률 분석 수행 (타임아웃과 경쟁)
    const analysisResult = await Promise.race([
      analyzeFileWithGemini({
        fileBuffer: buffer,
        mimeType: file.type || getMimeTypeFromExtension(file.name),
        fileName: file.name,
        apiKey: apiKey,
        useSearch: useSearch,
        modelName: modelName,
      }),
      timeoutPromise
    ]);

    return NextResponse.json(analysisResult);
  } catch (error: any) {
    console.error("API Route Error [analyze]:", error);
    
    if (error.message === "TIMEOUT_LIMIT_EXCEEDED") {
      return NextResponse.json(
        { 
          error: "TIMEOUT_LIMIT_EXCEEDED", 
          message: "구글 AI 서버의 분석 처리 시간이 5분을 초과하였습니다. 대용량 파일의 경우 '실시간 법률 그라운딩 검색'을 끄면 처리 속도가 3~5배 빨라집니다. 검색 기능을 끄고 다시 시도해 주세요."
        },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: error.message || "서버에서 파일을 분석하는 도중 에러가 발생했습니다." },
      { status: 500 }
    );
  }
}

// MIME 타입이 누락된 경우 파일 확장자를 통해 유추하는 헬퍼 함수
function getMimeTypeFromExtension(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "mp3": return "audio/mp3";
    case "wav": return "audio/wav";
    case "m4a": return "audio/m4a";
    case "ogg": return "audio/ogg";
    case "png": return "image/png";
    case "jpg":
    case "jpeg": return "image/jpeg";
    case "pdf": return "application/pdf";
    case "txt": return "text/plain";
    default: return "application/octet-stream";
  }
}
