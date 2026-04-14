import type { DesignNode } from '../types/design';

export async function generateDesignFromPrompt(userPrompt: string): Promise<DesignNode> {
  console.log('[Frontend] 🚀 Iniciando petición de diseño al backend proxy para el prompt:', userPrompt);

  try {
    console.log('[Frontend] 🌐 Enviando fetch a /api/generate-design...');
    const startTime = performance.now();
    
    const response = await fetch('/api/generate-design', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt: userPrompt })
    });

    const endTime = performance.now();
    console.log(`[Frontend] ⏱️ Tiempo de respuesta HTTP del backend: ${((endTime - startTime) / 1000).toFixed(2)}s`);
    console.log(`[Frontend] 📡 Status Code: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errText = await response.text();
      console.error(`[Frontend] ❌ Error en el backend: ${response.status} - ${errText}`);
      throw new Error(`Backend Error: ${response.status} ${errText}`);
    }

    console.log('[Frontend] ✅ Respuesta recibida exitosamente del backend. Extrayendo contenido...');
    const data = await response.json();
    
    if (!data.content) {
      console.error('[Frontend] ❌ Estructura de respuesta inesperada del backend:', data);
      throw new Error('Unexpected response structure from Backend');
    }

    let content = data.content;
    console.log('[Frontend] 📄 Contenido original recibido (primeros 100 caracteres):', content.substring(0, 100) + '...');

    // Clean up potential markdown formatting that the AI might incorrectly include
    content = content.replace(/```json/g, '').replace(/```/g, '').trim();

    try {
      console.log('[Frontend] 🧩 Intentando parsear contenido a JSON válido...');
      const parsedJson = JSON.parse(content) as DesignNode;
      console.log('[Frontend] 🎉 JSON parseado correctamente:', parsedJson);
      return parsedJson;
    } catch (parseError) {
      console.error("[Frontend] ❌ Error fatal: La IA no devolvió un JSON válido. Contenido recibido:", content);
      console.error("[Frontend] Detalle del error de parseo:", parseError);
      throw new Error('The AI responded with invalid JSON format.');
    }
  } catch (networkError) {
    console.error("[Frontend] ❌ Excepción capturada durante la ejecución de fetch o procesamiento:", networkError);
    
    // Fallback in case of network error or CORS issue
    console.log("[Frontend] 🔄 Usando diseño de fallback debido a un error de red...");
    return {
      type: "container",
      className: "flex flex-col items-center justify-center p-8 bg-brand-light min-h-[400px] w-full rounded-2xl shadow-xl border border-brand-mid/20",
      children: [
        {
          type: "text",
          className: "text-4xl md:text-5xl font-serif font-bold text-brand-dark mb-4 text-center",
          content: "Network Error"
        },
        {
          type: "text",
          className: "text-lg text-brand-mid mb-8 font-sans max-w-md text-center",
          content: "We couldn't reach the AI server. Please check your connection or try again later."
        },
        {
          type: "button",
          className: "px-8 py-3 bg-brand-orange text-brand-light font-medium rounded-full hover:opacity-90 transition-opacity shadow-md flex items-center gap-2",
          content: "Try Again",
          children: [
            { type: "icon", iconName: "RefreshCw", className: "w-4 h-4" }
          ]
        }
      ]
    };
  }
}
