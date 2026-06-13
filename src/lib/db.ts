const DB_NAME = "LegalGuardDB";
const DB_VERSION = 1;
const STORE_NAME = "analyses";

export interface AnalysisRecord {
  id: string;          // 고유 ID (생성 타임스탬프 등)
  title: string;       // 파일명 또는 제목
  type: "audio" | "document" | "text";
  timestamp: number;   // 저장 시간
  duration?: number;   // 음성 파일 재생 시간 (초)
  fileBlob?: Blob;     // 업로드된 원본 파일 (오디오, 이미지, PDF 등)
  fileName?: string;   // 파일 원래 이름
  fileType?: string;   // 파일 MIME 타입
  status: "completed" | "failed";
  results: {
    summary: {
      totalRisks: number;
      gradeCounts: {
        level5: number; // 매우 위험
        level4: number; // 위험
        level3: number; // 주의
        level2: number; // 참고
        level1: number; // 안전
      };
      primaryRiskCategory: string;
      overallSummary: string;
    };
    transcript: Array<{
      speaker?: string;
      time?: string; // "00:12" 형태
      text: string;
      grade: number; // 1 ~ 5
      riskAnalysis?: {
        law: string;
        description: string;
        precedents?: string[];
      };
    }>;
  };
}

export function initDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("IndexedDB is only available in browser environments"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(request.error);
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event) => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
  });
}

// 분석 데이터 저장
export async function saveAnalysis(record: AnalysisRecord): Promise<void> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(record);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

// 모든 분석 내역 조회 (최신순)
export async function getAllAnalyses(): Promise<AnalysisRecord[]> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      const records = request.result as AnalysisRecord[];
      // 시간순 내림차순 정렬
      records.sort((a, b) => b.timestamp - a.timestamp);
      resolve(records);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

// 특정 ID의 분석 내역 조회
export async function getAnalysis(id: string): Promise<AnalysisRecord | null> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);

    request.onsuccess = () => {
      resolve(request.result || null);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

// 분석 내역 삭제
export async function deleteAnalysis(id: string): Promise<void> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

// 데이터 전체 백업 (JSON 파일 다운로드용 문자열 변환)
// 크기가 매우 큰 파일 Blob 데이터는 제외하거나 base64로 포함할 수 있으나, 백업 파일 경량화를 위해
// 텍스트 분석 결과 위주로 백업하며, 파일 Blob이 꼭 필요한 경우 base64로 인코딩하여 포함합니다.
export async function exportBackup(): Promise<string> {
  const records = await getAllAnalyses();
  const backupData = await Promise.all(
    records.map(async (record) => {
      const copy = { ...record };
      
      // fileBlob이 있으면 base64 문자열로 변환하여 백업에 포함
      if (record.fileBlob) {
        try {
          const base64 = await blobToBase64(record.fileBlob);
          copy.fileBlob = base64 as any; // 임시 타입 변환
        } catch {
          delete copy.fileBlob;
        }
      }
      return copy;
    })
  );

  return JSON.stringify({
    appName: "LegalGuardAI",
    version: DB_VERSION,
    exportedAt: Date.now(),
    data: backupData,
  });
}

// 백업 데이터 복원
export async function importBackup(backupJsonStr: string): Promise<void> {
  const parsed = JSON.parse(backupJsonStr);
  if (parsed.appName !== "LegalGuardAI") {
    throw new Error("Invalid backup file format");
  }

  const db = await initDB();
  const records = parsed.data as any[];

  for (const record of records) {
    // base64 형태로 백업된 fileBlob 복원
    if (record.fileBlob && typeof record.fileBlob === "string") {
      try {
        record.fileBlob = base64ToBlob(record.fileBlob, record.fileType || "");
      } catch {
        delete record.fileBlob;
      }
    }
    await saveAnalysis(record);
  }
}

// Helper: Blob to Base64
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      // data:*/*;base64, 부분 제외하고 순수 base64 데이터만 추출
      const base64 = result.split(",")[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Helper: Base64 to Blob
function base64ToBlob(base64: string, mimeType: string): Blob {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}
