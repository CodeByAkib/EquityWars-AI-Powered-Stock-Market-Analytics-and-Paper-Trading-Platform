const GEMINI_MODEL = 'gemini-3.5-flash-lite';

/**
 * Generates text directly via the Gemini REST API as a local fallback
 * when the Inngest dev server is unavailable.
 */
export async function generateGeminiText(prompt: string, fallbackText: string): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return fallbackText;

    try {
        const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                }),
                cache: 'no-store',
            }
        );

        if (!res.ok) {
            console.warn(`Gemini API error ${res.status}:`, await res.text().catch(() => ''));
            return fallbackText;
        }

        const data = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        return text || fallbackText;
    } catch (err) {
        console.warn('Gemini fallback error:', err);
        return fallbackText;
    }
}
