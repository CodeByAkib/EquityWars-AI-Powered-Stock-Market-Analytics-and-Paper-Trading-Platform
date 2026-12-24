import { Inngest} from "inngest";

export const inngest = new Inngest({
    id: 'equitywars',
    ai: { gemini: { apiKey: process.env.GEMINI_API_KEY! }}
})
