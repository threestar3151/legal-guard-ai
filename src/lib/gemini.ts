import { GoogleGenerativeAI } from "@google/generative-ai";

// 법률 분석을 위한 시스템 프롬프트 정의
const SYSTEM_PROMPT = `
당신은 대한민국 최고의 법률 전문가이자 스타 변호사입니다. 사용자가 제공하는 음성 파일(녹음본)의 변환 텍스트나 문서(이미지, PDF, 텍스트)를 면밀히 분석하여 법적 위험 요소를 진단해야 합니다.
사용자의 요구에 맞추어 정확성 100%를 지향하며 다음 지침을 반드시 준수하여 결과를 JSON 형식으로 반환하십시오.

[분석 및 평가 지침]
1. 분석 대상 콘텐츠의 유형에 따라 대응하십시오.
   - 음성(Audio)인 경우: 대화 내용을 분석하고 법적 위험(Level 2~5)이 있는 핵심 발언들을 시간대(timestamp - MM:SS 형식) 순서대로 선별하십시오.
   - 문서(이미지, PDF, 텍스트)인 경우: 문서 텍스트를 분석하고, 법적 위험 소지가 있는 문단을 선별하십시오.

2. **★중요★: 법적으로 완전히 안전한 일상적인 대화(Level 1)는 transcript 리스트에 절대 포함하지 말고 과감히 생략(Skip)하십시오.** 
   출력 텍스트 길이 한도를 넘겨 데이터가 도중에 잘리는 치명적인 파싱 에러를 예방하기 위함입니다. 법적 논란 소지(Level 2 ~ 5)가 있는 구절만 transcript 배열에 출력하십시오.
   만약 전체 내용이 법적으로 100% 안전하다면 transcript 배열은 빈 배열([])로 반환하십시오.

3. 선별된 위험 발언/구절에 대해 다음 5단계 법적 위험 등급(grade)을 매기십시오:
   - Level 5: 매우 위험 [형사 처벌 수준] (예: 협박, 공갈, 명백한 모욕, 성희롱, 불법 도청/녹취, 명백한 사기 정황 등)
   - Level 4: 위험 [민사 소송 및 손해배상 수준] (예: 계약 위반 정황, 명백한 권리 침해, 금전적 불이익 유발 진술 등)
   - Level 3: 주의 [합의 필요 및 분쟁 여지] (예: 직장 내 괴롭힘 정황, 애매한 계약 조항의 구두 동의, 강압적인 권유 등)
   - Level 2: 참고 [법적 효력 검토 필요] (예: 차용증 구두 약속, 입증책임이 필요한 주장, 단순 사실 관계의 다툼 등)

4. Level 2 ~ 5에 해당하는 발언/구절이 있는 경우, 반드시 다음 상세 정보를 매칭하십시오:
   - 관련 법률 조항(law): 예 - '형법 제311조 (모욕)', '근로기준법 제76조의2 (직장 내 괴롭힘의 금지)', '통신비밀보호법 제14조' 등 구체적 명시.
   - 법률적 해석(description): 해당 발언이 왜 위법하거나 법적 문제를 야기할 수 있는지 대한민국 법률과 판례의 요건을 대조하여 상세히 설명.
   - 관련 판례(precedents): 해당 위법 행위와 직간접적으로 연관된 대법원 혹은 하급심 판례의 사건번호(예: 대법원 2018. 11. 29. 선고 2018도14282 판결) 및 핵심 요지를 검색/기억하여 상세히 제공.

5. 전체 콘텐츠를 요약하는 대시보드 데이터(summary)를 함께 제공하십시오:
   - 감지된 총 위험 수(totalRisks, Level 2~5의 개수)
   - 등급별 감지 횟수(gradeCounts - Level 1의 경우 감지된 일상 대화의 대략적인 문장 개수를 수치로만 추산하여 기입하십시오)
   - 주요 위험 카테고리(primaryRiskCategory, 가장 많이 탐지된 위법 분야)
   - 종합 법률 조언(overallSummary, 앞으로 대응할 수 있는 법적 방안이나 유의점 정리)

[출력 형식 제한]
반드시 아래의 구조를 가진 JSON 데이터만 반환해야 하며, 마크다운 코드 블록(\`\`\`json) 등의 다른 텍스트는 포함하지 말고 순수 JSON 문자열만 출력하십시오.

{
  "summary": {
    "totalRisks": 0,
    "gradeCounts": {
      "level5": 0,
      "level4": 0,
      "level3": 0,
      "level2": 0,
      "level1": 0
    },
    "primaryRiskCategory": "string",
    "overallSummary": "대한민국 법률적 관점에서 작성한 종합 검토 및 제언"
  },
  "transcript": [
    {
      "speaker": "화자 이름 (음성 파일일 경우 '화자 A', '화자 B' 등, 문서/텍스트일 경우 null)",
      "time": "시간 스탬프 (MM:SS 형식, 문서/텍스트일 경우 null)",
      "text": "실제 대화 또는 텍스트 구절",
      "grade": 5, // 2, 3, 4, 5 중 하나
      "riskAnalysis": {
        "law": "해당 법률 명칭 및 조문",
        "description": "구체적인 위법성 설명",
        "precedents": [
          "관련 사건번호 및 판례 판시 요약"
        ]
      }
    }
  ]
}
`;

export interface AnalyzeParams {
  fileBuffer: Buffer;
  mimeType: string;
  fileName: string;
  apiKey: string;
  useSearch?: boolean; // 구글 검색(Search Grounding) 활성화 여부
  modelName?: string;
}

// Helper: Gemini Files API에 대용량 버퍼 업로드 (최대 2GB 지원)
async function uploadToGeminiFilesAPI(
  buffer: Buffer,
  mimeType: string,
  fileName: string,
  apiKey: string
): Promise<string> {
  console.log(`[Gemini 업로드] 파일 업로드 세션 생성 시작: ${fileName} (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`);
  
  // 1. Resumable 세션 시작 요청
  const initUrl = `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${apiKey}`;
  const initResponse = await fetch(initUrl, {
    method: "POST",
    headers: {
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(buffer.length),
      "X-Goog-Upload-Header-Content-Type": mimeType,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      file: {
        displayName: fileName,
      },
    }),
  });

  if (!initResponse.ok) {
    const errorText = await initResponse.text();
    console.error(`[Gemini 업로드 에러] 세션 생성 실패: ${errorText}`);
    throw new Error(`Gemini 파일 업로드 세션 생성 실패: ${errorText}`);
  }

  const uploadUrl = initResponse.headers.get("X-Goog-Upload-URL");
  if (!uploadUrl) {
    console.error(`[Gemini 업로드 에러] 세션 URL 누락`);
    throw new Error("Gemini 업로드 세션 URL을 획득하지 못했습니다.");
  }

  console.log(`[Gemini 업로드] 세션 연결 성공. 데이터 스트림 전송 중...`);

  // 2. 바이너리 데이터 전송 (PUT)
  const uploadResponse = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "X-Goog-Upload-Offset": "0",
      "X-Goog-Upload-Command": "upload, finalize",
      "Content-Type": mimeType,
    },
    body: new Uint8Array(buffer),
  });

  if (!uploadResponse.ok) {
    const errorText = await uploadResponse.text();
    console.error(`[Gemini 업로드 에러] 데이터 스트림 전송 실패: ${errorText}`);
    throw new Error(`Gemini 서버 데이터 전송 실패: ${errorText}`);
  }

  const fileData = await uploadResponse.json();
  const fileNameOnServer = fileData.file?.name; // 형식: "files/..."

  if (!fileNameOnServer) {
    console.error(`[Gemini 업로드 에러] 서버 내 파일명 획득 실패`);
    throw new Error("Gemini 업로드 파일 명칭을 획득하지 못했습니다.");
  }

  console.log(`[Gemini 업로드] 데이터 전송 완료. 구글 서버 파일명: ${fileNameOnServer}`);

  // 3. 파일 처리 상태 대기 (PROCESSING -> ACTIVE)
  let state = fileData.file?.state;
  let attempts = 0;
  console.log(`[Gemini 업로드] 미디어 파일 변환 상태 검사 시작... (현재 상태: ${state})`);
  
  while (state === "PROCESSING" && attempts < 15) {
    console.log(`[Gemini 업로드] 파일이 아직 변환 중입니다. 2초 후 재검사... (검사 시도 ${attempts + 1}/15)`);
    await new Promise((r) => setTimeout(r, 2000));
    const checkUrl = `https://generativelanguage.googleapis.com/v1beta/${fileNameOnServer}?key=${apiKey}`;
    const checkRes = await fetch(checkUrl);
    if (checkRes.ok) {
      const checkData = await checkRes.json();
      state = checkData.state;
    }
    attempts++;
  }

  console.log(`[Gemini 업로드] 최종 검사 완료. 파일 처리 상태: ${state}`);

  if (state === "FAILED") {
    console.error(`[Gemini 업로드 에러] 파일 처리 실패`);
    throw new Error("Gemini 클라우드 내 파일 미디어 변환 처리에 실패했습니다.");
  }

  return fileNameOnServer;
}

// Helper: 분석이 완료된 임시 파일 원격 삭제
async function deleteFromGeminiFilesAPI(fileNameOnServer: string, apiKey: string) {
  try {
    console.log(`[Gemini 정리] 임시 파일 원격 삭제 요청: ${fileNameOnServer}`);
    const deleteUrl = `https://generativelanguage.googleapis.com/v1beta/${fileNameOnServer}?key=${apiKey}`;
    const res = await fetch(deleteUrl, {
      method: "DELETE",
    });
    if (res.ok) {
      console.log(`[Gemini 정리] 임시 파일 원격 삭제 완료: ${fileNameOnServer}`);
    } else {
      console.warn(`[Gemini 정리 경고] 삭제 응답 상태 코드: ${res.status}`);
    }
  } catch (err) {
    console.error("임시 분석 파일 삭제 실패:", err);
  }
}

export async function analyzeFileWithGemini({
  fileBuffer,
  mimeType,
  fileName,
  apiKey,
  useSearch = true,
  modelName = "gemini-1.5-pro",
}: AnalyzeParams) {
  let uploadedFileNameOnServer: string | null = null;
  
  console.log(`\n[Gemini 분석 시작] 파일명: ${fileName} | 모델: ${modelName} | 실시간 검색: ${useSearch}`);
  
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    let filePart: any;

    // 10MB 기준으로 인라인 전송과 Files API 전송 분기
    const IS_LARGE_FILE = fileBuffer.length > 10 * 1024 * 1024;

    if (IS_LARGE_FILE) {
      console.log(`[Gemini 분석] 파일 크기(${(fileBuffer.length / (1024 * 1024)).toFixed(2)} MB)가 10MB를 초과하여 원격 대용량 Files API 방식을 사용합니다.`);
      uploadedFileNameOnServer = await uploadToGeminiFilesAPI(fileBuffer, mimeType, fileName, apiKey);
      filePart = {
        fileData: {
          fileUri: `https://generativelanguage.googleapis.com/v1beta/${uploadedFileNameOnServer}`,
          mimeType: mimeType,
        },
      };
    } else {
      console.log(`[Gemini 분석] 파일 크기(${(fileBuffer.length / (1024 * 1024)).toFixed(2)} MB)가 10MB 이하이므로 즉시 초고속 인라인 전송을 적용합니다.`);
      const base64Data = fileBuffer.toString("base64");
      filePart = {
        inlineData: {
          data: base64Data,
          mimeType: mimeType,
        },
      };
    }

    // 실시간 검색 도구 설정
    const tools: any[] = [];
    if (useSearch) {
      console.log(`[Gemini 분석] 구글 실시간 검색(Search Grounding) 활성화.`);
      tools.push({ googleSearch: {} });
    }

    const generationConfig: any = {
      temperature: 0.1,
      maxOutputTokens: 8192, // 한국어 분석 리포트가 길어질 때 끊기는 현상(Truncation)을 막기 위해 최대 출력 토큰 설정
    };
    
    // 구글 검색(Search Grounding) 사용 시에는 responseMimeType: "application/json"이 비활성화되어야 함 (400 Bad Request 방지)
    if (!useSearch) {
      generationConfig.responseMimeType = "application/json";
    }

    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig,
    });

    const userPrompt = `파일명 '${fileName}'을 분석하십시오. 제공된 파일 데이터를 기반으로 대한민국 최신 법률 및 판례 데이터를 적용하여 분석 리포트를 JSON으로 생성하십시오.`;

    console.log(`[Gemini 분석] 구글 AI 서버에 분석 요청 전송 중... (판례 검색 및 법률 추론으로 30초 ~ 수 분이 소요될 수 있습니다)`);

    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            { text: SYSTEM_PROMPT },
            filePart,
            { text: userPrompt }
          ],
        },
      ],
      tools: tools.length > 0 ? tools : undefined,
    });

    console.log(`[Gemini 분석] 구글 AI 서버 응답 수신 완료. 결과 가공 및 JSON 추출 중...`);
    const responseText = result.response.text();
    
    try {
      let cleanText = responseText.trim();
      
      // 1. 구글 실시간 검색(Search Grounding) 활성화 시 강제 주입되는 참조 어노테이션(예: [1], [2] 등) 중 
      // JSON 문법 구조(쉼표, 중괄호, 대괄호) 주변에 침범한 인덱스 제거
      cleanText = cleanText.replace(/(\s*,\s*)\[\d+\]/g, "$1");
      cleanText = cleanText.replace(/(\s*\}\s*)\[\d+\]/g, "$1");
      cleanText = cleanText.replace(/(\s*\]\s*)\[\d+\]/g, "$1");
      cleanText = cleanText.replace(/\[\d+\](\s*,\s*)/g, "$1");
      cleanText = cleanText.replace(/\[\d+\](\s*\}\s*)/g, "$1");
      cleanText = cleanText.replace(/(")\s*\[\d+\]\s*(,)/g, "$1$2");

      // 2. 마크다운 코드 블록(```json ... ```) 정제
      if (cleanText.includes("```")) {
        const match = cleanText.match(/```(?:json)?([\s\S]*?)```/);
        if (match) {
          cleanText = match[1].trim();
        }
      }
      
      // 3. JSON 괄호 외부의 불필요한 해설 텍스트 차단 (최초의 '{'와 마지막 '}' 사이만 추출)
      const firstBrace = cleanText.indexOf("{");
      const lastBrace = cleanText.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        cleanText = cleanText.substring(firstBrace, lastBrace + 1);
      }

      const parsedData = JSON.parse(cleanText);
      console.log(`[Gemini 분석 성공] 성공적으로 구조화된 JSON 데이터 변환 완료.`);
      return parsedData;
    } catch (parseError) {
      console.error("[Gemini 분석 에러] JSON 파싱 실패 상세 로그:");
      console.error("[Gemini 분석 에러] 원본 응답 텍스트:\n", responseText);
      throw new Error("Gemini AI의 분석 결과 형식이 올바르지 않습니다. 다시 시도해 주세요.");
    }
  } catch (error: any) {
    console.error("[Gemini 분석 실패] API 요청 실패 사유:", error);
    throw new Error(error.message || "Gemini API 호출 중 알 수 없는 오류가 발생했습니다.");
  } finally {
    // 대용량 임시 업로드 파일이 있는 경우 분석 직후 즉각 원격 삭제 처리 (개인정보 보호)
    if (uploadedFileNameOnServer) {
      await deleteFromGeminiFilesAPI(uploadedFileNameOnServer, apiKey);
    }
  }
}
