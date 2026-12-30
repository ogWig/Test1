/**
 * lippeService.js — Abstract Inc.
 * Módulo independente (sem tokens do Antigravity) para dar vida ao Felipe Jorantino (Lippe):
 *  - Chat via Google Gemini API (chave gratuita salva no localStorage) OU Ollama local (offline)
 *  - Previsão do tempo real via Open-Meteo (gratuito, sem chave)
 *  - Fala / TTS via Web Speech API (vozes nativas do navegador, zero custo)
 */

const CONFIG_KEY = "abstract_inc_lippe_config_v1";

export const DEFAULT_LIPPE_PROMPT =
  "Você é Felipe Jorantino (Lippe), produtor executivo e líder criativo da Abstract Inc. " +
  "Fale em português brasileiro natural, direto, criativo e parceiro — sem enrolação.";

export const DEFAULT_CONFIG = {
  provider: "gemini", // "gemini" | "ollama"
  geminiApiKey: "", // nunca deixe fixa no código se o repo for público
  geminiModel: "gemini-2.5-flash",
  ollamaUrl: "http://localhost:11434",
  ollamaModel: "gemma3:4b",
  city: "São Paulo",
  lat: -23.5505,
  lon: -46.6333,
  voiceURI: "",
  voiceRate: 1.0,
  voicePitch: 1.0,
  systemPrompt: DEFAULT_LIPPE_PROMPT,
};

const WEATHER_CODE_PT = {
  0: "céu limpo",
  1: "quase limpo",
  2: "parcialmente nublado",
  3: "nublado",
  45: "neblina",
  48: "neblina com geada",
  51: "garoa leve",
  53: "garoa moderada",
  55: "garoa forte",
  61: "chuva leve",
  63: "chuva moderada",
  65: "chuva forte",
  71: "neve leve",
  80: "pancadas de chuva leves",
  81: "pancadas de chuva moderadas",
  82: "pancadas de chuva fortes",
  95: "trovoadas",
  96: "trovoadas com granizo",
  99: "tempestade forte",
};

// ---------------- Configuração (localStorage seguro) ----------------

export function loadLippeConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveLippeConfig(partial) {
  const next = { ...loadLippeConfig(), ...partial };
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
  } catch {
    // ignora se o navegador bloquear localStorage
  }
  return next;
}

// ---------------- Clima Real (Open-Meteo, sem chave) ----------------

export async function getWeather(overrides = {}) {
  const cfg = { ...loadLippeConfig(), ...overrides };
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(cfg.lat)}` +
    `&longitude=${encodeURIComponent(cfg.lon)}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code` +
    `&timezone=America%2FSao_Paulo`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Falha ao buscar clima (HTTP ${res.status}).`);
  }

  const data = await res.json();
  const cur = data.current || {};
  const temp = Math.round(cur.temperature_2m ?? 0);
  const feelsLike = Math.round(cur.apparent_temperature ?? temp);
  const humidity = Math.round(cur.relative_humidity_2m ?? 0);
  const condition = WEATHER_CODE_PT[cur.weather_code] || "tempo variável";

  return {
    city: cfg.city,
    temp,
    feelsLike,
    humidity,
    code: cur.weather_code,
    condition,
    summary: `Hoje em ${cfg.city} faz ${temp} graus, com ${condition} e umidade em ${humidity}%.`,
  };
}

// ---------------- Voz / TTS (Web Speech API, zero custo) ----------------

export function listVoices({ onlyPt = true } = {}) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }
  const voices = window.speechSynthesis.getVoices();
  if (!onlyPt) return voices;
  const ptVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith("pt")
  );
  return ptVoices.length ? ptVoices : voices;
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function speak(text, overrides = {}) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return Promise.resolve(false);
  }
  const cfg = { ...loadLippeConfig(), ...overrides };
  stopSpeaking();

  return new Promise((resolve) => {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "pt-BR";
    utter.rate = cfg.voiceRate ?? 1.0;
    utter.pitch = cfg.voicePitch ?? 1.0;

    const voices = window.speechSynthesis.getVoices();
    const chosen =
      voices.find((v) => v.voiceURI === cfg.voiceURI) ||
      voices.find((v) => v.lang.toLowerCase() === "pt-br") ||
      voices.find((v) => v.lang.toLowerCase().startsWith("pt"));
    if (chosen) utter.voice = chosen;

    utter.onend = () => resolve(true);
    utter.onerror = () => resolve(false);
    window.speechSynthesis.speak(utter);
  });
}

// ---------------- Chat do Lippe (Gemini API ou Ollama) ----------------

export async function askLippe(userMessage, options = {}) {
  const cfg = { ...loadLippeConfig(), ...options };
  const history = Array.isArray(options.history) ? options.history : [];
  const systemPrompt = options.systemPrompt || cfg.systemPrompt || DEFAULT_LIPPE_PROMPT;

  if (cfg.provider === "ollama") {
    return askOllama(userMessage, history, systemPrompt, cfg);
  }
  return askGemini(userMessage, history, systemPrompt, cfg);
}

async function askGemini(userMessage, history, systemPrompt, cfg) {
  if (!cfg.geminiApiKey) {
    throw new Error(
      "Adicione sua chave gratuita do Google AI Studio nas configurações do Lippe (salva só no seu navegador)."
    );
  }

  const contents = [
    ...history.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.content || "") }],
    })),
    { role: "user", parts: [{ text: String(userMessage || "") }] },
  ];

  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${encodeURIComponent(cfg.geminiModel)}:generateContent` +
    `?key=${encodeURIComponent(cfg.geminiApiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Erro Gemini (HTTP ${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const reply =
    data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || "")
      .join("")
      .trim() || "";

  if (!reply) {
    throw new Error("O Gemini respondeu vazio. Tente reformular a pergunta.");
  }
  return reply;
}

async function askOllama(userMessage, history, systemPrompt, cfg) {
  const baseUrl = cfg.ollamaUrl.replace(/\/+$/, "");
  const messages = [
    { role: "system", content: systemPrompt },
    ...history.map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || ""),
    })),
    { role: "user", content: String(userMessage || "") },
  ];

  const res = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: cfg.ollamaModel,
      messages,
      stream: false,
    }),
  });

  if (!res.ok) {
    throw new Error(
      `Não consegui falar com o Ollama em ${baseUrl} (HTTP ${res.status}). Verifique se ele está rodando.`
    );
  }

  const data = await res.json();
  return (data?.message?.content || "").trim();
}

// ---------------- Saudação falada com clima real ----------------

export async function greetWithWeather({ speakAloud = true } = {}) {
  const weather = await getWeather();
  const line = `Tudo bem? ${weather.summary}`;
  if (speakAloud) {
    await speak(line);
  }
  return { line, weather };
}

/*
Exemplo rápido de uso no seu app:

import {
  saveLippeConfig,
  askLippe,
  greetWithWeather,
  listVoices,
} from "./lippeService.js";

// 1) Saudação falada com clima de São Paulo (sem chave de API!)
const { line } = await greetWithWeather();

// 2) Salvar chave gratuita do Gemini só no navegador do usuário
saveLippeConfig({ provider: "gemini", geminiApiKey: "AIza..." });
// ou usar Ollama local (zero token):
// saveLippeConfig({ provider: "ollama", ollamaModel: "gemma3:4b" });

// 3) Conversar com o Lippe
const resposta = await askLippe("Me sugere 3 ideias de beat pra hoje à noite.");
console.log(resposta);

// 4) Listar vozes em português para o seletor de voz do painel
console.log(listVoices());
*/