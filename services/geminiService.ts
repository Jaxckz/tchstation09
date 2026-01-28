
import { GoogleGenAI, Type } from "@google/genai";
import { LogEntry, TodoEntry } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function analyzeLogWithSOP(content: string, equipment?: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `你是一名广电系统高级总工。基于以下描述，请执行：
      1. 总结故障现象。
      2. 如果提到具体设备（${equipment || '未指定'}），请从广电标准库中提取该类设备的常见排查SOP（标准作业程序）。
      3. 评估该问题是否会导致“停播”风险。
      内容：${content}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            sop: { type: Type.STRING, description: "建议的SOP步骤" },
            riskLevel: { type: Type.STRING, enum: ["高", "中", "低"] },
            signalNodes: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING }, 
              description: "提取的信号链路节点"
            }
          },
          required: ["summary", "sop", "riskLevel"]
        }
      }
    });
    // Use .text property directly
    return response.text ? JSON.parse(response.text.trim()) : null;
  } catch (error) {
    console.error("AI Analysis failed", error);
    return null;
  }
}

export async function predictPredictiveRisk(logs: LogEntry[]) {
  const context = logs.slice(0, 20).map(l => `[${l.location}] ${l.category}: ${l.title}`).join('\n');
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: `你是电视台的安全运行专家。分析以下近期运维趋势，识别潜在的周期性隐患或待爆发的重大故障风险（例如某机房频繁报错）：\n\n${context}`,
      config: { temperature: 0.2 }
    });
    // Use .text property directly
    return response.text || "无法生成风险预测。";
  } catch (error) {
    console.error("Risk prediction failed", error);
    return "无法进行风险预测，请手动核查。";
  }
}

export async function generateHandoverReport(logs: LogEntry[], tasks: TodoEntry[]) {
  const context = `
    日志: ${logs.map(l => `[${l.location || '未知'}] ${l.title}`).join('; ')}
    待办: ${tasks.map(t => `[${t.priority}] ${t.title}`).join('; ')}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: `作为交接班助理，请基于以上数据生成一份严谨的「广电技术值班交接单」。包括已恢复信号、待观察设备、和需要下一班重点复核的4K/8K信号源。内容：${context}`,
    });
    // Use .text property directly
    return response.text || "生成内容为空。";
  } catch (error) {
    console.error("Handover report generation failed", error);
    return "生成失败。";
  }
}

// Added generateWeeklyReport for Stats component
export async function generateWeeklyReport(logs: LogEntry[], tasks: TodoEntry[]) {
  const context = `
    本周日志概览: ${logs.slice(0, 50).map(l => `[${l.location || '未知'}] ${l.category}: ${l.title}`).join('\n')}
    本周任务概览: ${tasks.slice(0, 50).map(t => `[${t.priority}] ${t.title} (${t.status})`).join('\n')}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: `你是一名资深的广电技术主管。请基于以下本周的运维日志和事项清单，生成一份专业的工作周报。
      要求：
      1. 总结核心运行数据。
      2. 归纳主要完成的技术改造或维保事项。
      3. 重点列出遗留的待处理风险点。
      4. 语言风格严谨专业。
      内容：${context}`,
    });
    return response.text || "生成周报内容为空。";
  } catch (error) {
    console.error("Generate weekly report failed", error);
    return "周报生成失败，请检查网络或稍后再试。";
  }
}
