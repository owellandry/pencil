import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Cargar variables de entorno del archivo .env de la raíz
dotenv.config();

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const SYSTEM_PROMPT = `
You are an expert UI/UX designer and frontend developer.
Your task is to generate a responsive webpage layout design in a STRICT JSON format.
The layout must be modern, beautiful, and use Tailwind CSS classes for styling.

IMPORTANT RULES:
1. ONLY return a valid JSON object. No markdown formatting (like \`\`\`json), no explanations, no text before or after the JSON.
2. The root object must represent a single container.
3. Use the following brand colors via Tailwind classes:
   - bg-brand-light, text-brand-light (#faf9f5)
   - bg-brand-dark, text-brand-dark (#141413)
   - bg-brand-mid, text-brand-mid (#b0aea5)
   - bg-brand-subtle, text-brand-subtle (#e8e6dc)
   - bg-brand-orange, text-brand-orange (#d97757)
   - bg-brand-blue, text-brand-blue (#6a9bcc)
   - bg-brand-green, text-brand-green (#788c5d)
4. Use font-sans (Poppins) for UI/buttons/small text, and font-serif (Lora) for headings/large text.
5. Use responsive prefixes (sm:, md:, lg:) to ensure the design looks good on all screen sizes.
6. The JSON structure MUST follow this exact schema:
   {
     "type": "container" | "text" | "button" | "image" | "icon",
     "className": "string containing tailwind classes",
     "content": "string for text or button labels (optional)",
     "src": "image url (optional)",
     "iconName": "string representing a lucide icon like 'ArrowRight', 'Check', 'Star' (optional)",
     "children": [ array of child objects following this same schema ]
   }

Example of a valid response:
{
  "type": "container",
  "className": "flex flex-col items-center justify-center p-8 bg-brand-light min-h-[400px] w-full rounded-2xl shadow-xl border border-brand-mid/20",
  "children": [
    {
      "type": "text",
      "className": "text-4xl md:text-5xl font-serif font-bold text-brand-dark mb-4 text-center",
      "content": "A new era of design"
    },
    {
      "type": "text",
      "className": "text-lg text-brand-mid mb-8 font-sans max-w-md text-center",
      "content": "Experience the perfect blend of artificial intelligence and human creativity."
    },
    {
      "type": "button",
      "className": "px-8 py-3 bg-brand-orange text-brand-light font-medium rounded-full hover:opacity-90 transition-opacity shadow-md flex items-center gap-2",
      "content": "Get Started",
      "children": [
        { "type": "icon", "iconName": "ArrowRight", "className": "w-4 h-4" }
      ]
    }
  ]
}
`;

app.post('/api/generate-design', async (req, res) => {
  const { prompt } = req.body;
  
  console.log(`[Backend] 🚀 Recibida petición para prompt: "${prompt}"`);

  if (!prompt) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  const apiKey = process.env.VITE_OPENROUTER_API_KEY;
  const model = process.env.VITE_OPENROUTER_MODEL || 'arcee-ai/trinity-large-preview:free';

  if (!apiKey) {
    console.error('[Backend] ❌ VITE_OPENROUTER_API_KEY no encontrada en .env');
    return res.status(500).json({ error: 'API Key missing on server' });
  }

  try {
    console.log(`[Backend] 🌐 Llamando a OpenRouter con modelo ${model}...`);
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://trae.ai', 
        'X-Title': 'Brand Identity Mockup',
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Backend] ❌ OpenRouter API Error: ${response.status} - ${errorText}`);
      return res.status(response.status).json({ error: errorText });
    }

    const data = await response.json();
    const content = data.choices[0].message.content;
    console.log(`[Backend] ✅ Respuesta de OpenRouter recibida correctamente`);
    
    res.json({ content });

  } catch (error) {
    console.error('[Backend] ❌ Excepción en el servidor:', error);
    res.status(500).json({ error: 'Internal Server Error fetching from OpenRouter' });
  }
});

app.listen(PORT, () => {
  console.log(`[Backend] 🟢 Servidor Express corriendo en http://localhost:${PORT}`);
});
