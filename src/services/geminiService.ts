import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface InterviewQuestion {
  question: string;
  context?: string;
}

export async function generateQuestions(jobTitle: string, jobDescription: string): Promise<InterviewQuestion[]> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `你是一位资深面试官。请根据以下岗位名称和职位描述（JD），生成 5 个具有挑战性且相关的面试问题。
    
    岗位名称：${jobTitle}
    职位描述：${jobDescription}
    
    请以结构化的 JSON 格式返回问题。请务必使用中文。`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING, description: "面试问题内容" },
            context: { type: Type.STRING, description: "基于 JD 提出此问题的背景原因" }
          },
          required: ["question"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    console.error("Failed to parse questions", e);
    return [];
  }
}

export interface EvaluationResult {
  transcription: string;
  feedback: string;
  score: number; // 0-100
  fitLevel: string; // e.g., "高度匹配", "基本匹配", "不匹配"
}

export async function evaluateResponse(
  jobTitle: string,
  jobDescription: string,
  question: string,
  audioBase64: string,
  mimeType: string
): Promise<EvaluationResult> {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [
      {
        text: `你是一位资深招聘专家。我将为你提供职位描述、面试问题以及候选人的语音回答。
        
        岗位名称：${jobTitle}
        职位描述：${jobDescription}
        面试问题：${question}
        
        请执行以下操作：
        1. 准确转录语音回答内容（使用中文）。
        2. 根据岗位要求评估该回答。
        3. 给出 0 到 100 的评分。
        4. 确定该回答的匹配程度（高度匹配、基本匹配、不匹配）。
        
        请以 JSON 格式返回结果，所有文字描述请使用中文。`
      },
      {
        inlineData: {
          data: audioBase64,
          mimeType: mimeType
        }
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          transcription: { type: Type.STRING, description: "候选人回答的文字转录" },
          feedback: { type: Type.STRING, description: "针对该回答的建设性反馈" },
          score: { type: Type.NUMBER, description: "评分 (0-100)" },
          fitLevel: { type: Type.STRING, description: "匹配程度：高度匹配、基本匹配、不匹配" }
        },
        required: ["transcription", "feedback", "score", "fitLevel"]
      }
    }
  });

  try {
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Failed to parse evaluation", e);
    throw new Error("评估失败");
  }
}

export async function generateFinalReport(
  jobTitle: string,
  jobDescription: string,
  evaluations: EvaluationResult[]
): Promise<string> {
  const summary = evaluations.map((e, i) => `问题 ${i+1} 评分: ${e.score}, 匹配度: ${e.fitLevel}\n回答转录: ${e.transcription}`).join("\n\n");
  
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `你是一位资深招聘总监。基于候选人在 ${jobTitle} 岗位面试中的多次回答表现，请提供一份最终的综合评估报告。
    
    职位描述：${jobDescription}
    
    各环节表现摘要：
    ${summary}
    
    报告应包括：
    1. 总体评价
    2. 核心优势
    3. 待提升项
    4. 最终录用建议（建议录用/不建议录用）及理由。
    
    请使用 Markdown 格式输出，并确保全部使用中文。`
  });

  return response.text || "生成报告失败。";
}
