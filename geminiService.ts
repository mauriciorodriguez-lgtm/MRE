
import { GoogleGenAI, Type } from "@google/genai";
import { UserInfo, ProductInfo, AnalysisResult, TariffSuggestion } from "../types";

/**
 * Registra los datos del usuario en Google Sheets.
 */
export const registerUserLead = async (user: UserInfo, product?: ProductInfo): Promise<boolean> => {
  const GOOGLE_SHEETS_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbxFL77qrBGTL1svkbhjecwn9y_tp3EJbHv6MPPKLYQzbHOQKXXu0lLvcLA_a2rmLmUV/exec";

  const operationTypeMap = {
    import: 'Importación',
    export: 'Exportación',
    production: 'Producción Nacional'
  };

  const leadData = {
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    product: product?.name || "Registro Inicial",
    operationType: product ? operationTypeMap[product.operationType] : "N/A",
    destinationCountry: product?.destinationCountry || "Ecuador",
    tariffCode: product?.tariffCode || "N/A",
    timestamp: new Date().toLocaleString('es-EC'),
    source: 'Upcontrol Quality Tool'
  };

  try {
    await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: 'POST',
      mode: 'no-cors', 
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(leadData),
    });
    return true;
  } catch (error) {
    console.error("Error lead sync:", error);
    return false;
  }
};

/**
 * Analiza requisitos técnicos usando Gemini 3 Pro con Pensamiento Profundo (Thinking) y Google Search.
 */
export const analyzeProductQualityRequirements = async (
  user: UserInfo,
  product: ProductInfo
): Promise<AnalysisResult> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const isExport = product.operationType === 'export';
  const targetMarket = isExport ? product.destinationCountry : 'Ecuador';

  const prompt = `
    Actúa como Experto Senior en Infraestructura de la Calidad en Ecuador para Upcontrol S.A.
    Analiza exhaustivamente:
    Producto: "${product.name}"
    Partida Arancelaria: "${product.tariffCode}"
    Operación: ${product.operationType} (${targetMarket}).

    REQUISITO CRÍTICO: Debes buscar y citar información actualizada de:
    - Normalización: Normas INEN vigentes (consultar apps.normalizacion.gob.ec).
    - Reglamentación: Reglamentos Técnicos Ecuatorianos (RTE) o resoluciones ARCSA.
    - Acreditación: Requisitos para organismos de inspección o laboratorios (SAE).
    - Metrología: Requisitos de rotulado y etiquetado (INEN 022).
    
    Responde estrictamente en el formato JSON definido.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingBudget: 32768 },
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          obligatoryRequirements: {
            type: Type.OBJECT,
            properties: {
              normalization: { type: Type.STRING },
              regulation: { type: Type.STRING },
              accreditation: { type: Type.STRING },
              metrology: { type: Type.STRING },
            },
            required: ["normalization", "regulation", "accreditation", "metrology"]
          },
          optionalRequirements: {
            type: Type.ARRAY,
            items: { 
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING }
              },
              required: ["title", "description"]
            }
          }
        },
        required: ["obligatoryRequirements", "optionalRequirements"]
      }
    }
  });

  const text = response.text || '{}';
  const rawData = JSON.parse(text);
  
  return {
    ...rawData,
    groundingSources: response.candidates?.[0]?.groundingMetadata?.groundingChunks || []
  };
};

export const suggestTariffCode = async (productName: string): Promise<TariffSuggestion[]> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `Sugiere 3 partidas arancelarias de 10 dígitos válidas para "${productName}" en el Arancel de Ecuador. Responde en JSON.`;
  
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { 
            type: Type.OBJECT,
            properties: {
              code: { type: Type.STRING },
              name: { type: Type.STRING }
            },
            required: ["code", "name"]
          }
        }
      }
    });
    return JSON.parse(response.text || '[]');
  } catch (error) {
    return [];
  }
};

export const startChatSession = (systemInstruction: string) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  return ai.chats.create({
    model: 'gemini-3-flash-preview',
    config: {
      systemInstruction: `${systemInstruction} Eres el soporte técnico experto de Upcontrol S.A. Ayuda a navegar procesos de calidad, normas INEN, registros ARCSA y SAE. Usa Google Search para confirmar normativas publicadas en el Registro Oficial de Ecuador.`,
      tools: [{ googleSearch: {} }]
    }
  });
};
