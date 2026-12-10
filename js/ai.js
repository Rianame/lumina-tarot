/**
 * AI 适配器 + 本地设置 + 离线兜底解读
 * - 采用通用 OpenAI 兼容 Chat Completions 接口（/chat/completions）
 * - API Key 仅保存在浏览器 localStorage，不写入代码、不上传到仓库
 * - 未配置 Key、接口失败或网络不可用时，自动回退到内置静态牌义解读
 */

const TarotSettings = (function () {
  const STORAGE_KEY = "tarot.settings.v1";

  const PRESETS = {
    ark: {
      label: "豆包 / 火山方舟 Ark",
      baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
      modelPlaceholder: "例如 doubao-pro-32k（填写你在方舟开通的模型 ID）"
    },
    deepseek: {
      label: "DeepSeek",
      baseUrl: "https://api.deepseek.com",
      modelPlaceholder: "例如 deepseek-chat"
    },
    openai: {
      label: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      modelPlaceholder: "例如 gpt-4o-mini"
    },
    gemini: {
      label: "Gemini 兼容端点",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
      modelPlaceholder: "例如 gemini-1.5-flash"
    }
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        preset: parsed.preset || "",
        baseUrl: parsed.baseUrl || "",
        apiKey: parsed.apiKey || "",
        model: parsed.model || ""
      };
    } catch (e) {
      return { preset: "", baseUrl: "", apiKey: "", model: "" };
    }
  }

  function save(settings) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }

  function clear() {
    localStorage.removeItem(STORAGE_KEY);
  }

  return { load, save, clear, PRESETS };
})();

const TarotReading = (function () {
  function orientationText(orientation) {
    return orientation === "up" ? "正位" : "逆位";
  }

  /** 生成离线兜底解读文本（Markdown 风格纯文本，由前端统一转义渲染） */
  function buildFallback(spreadKey, cards) {
    const spread = SPREADS[spreadKey];
    const lines = [];
    lines.push("## 牌位解读");

    cards.forEach((entry, index) => {
      const pos = spread.positions[index];
      const c = entry.card;
      const ori = orientationText(entry.orientation);
      const keywords = entry.orientation === "up" ? c.keywordsUp : c.keywordsRev;
      const meaning = entry.orientation === "up" ? c.meaningUp : c.meaningRev;
      lines.push(`### ${pos.label} · ${c.name}（${ori}）`);
      lines.push(`关键词：${keywords.join("、")}`);
      lines.push(`牌义：${meaning}`);
    });

    lines.push("## 综合建议");
    lines.push(FALLBACK_ADVICE[spreadKey] || FALLBACK_ADVICE.single);
    lines.push("（当前为内置静态牌义解读；在设置页填入兼容 OpenAI 接口的 API 配置后，可获得结合你问题的个性化 AI 解读。）");
    return lines.join("\n\n");
  }

  return { buildFallback, orientationText };
})();

const TarotAI = (function () {
  function normalizeBaseUrl(baseUrl) {
    return (baseUrl || "").replace(/\/+$/, "");
  }

  function buildUserPrompt(question, spreadKey, cards) {
    const spread = SPREADS[spreadKey];
    const lines = [];
    lines.push(`用户的问题：${question || "（用户未填写具体问题，按当下心境抽取指引）"}`);
    lines.push(`牌阵：${spread.label}`);
    lines.push("抽牌结果：");
    cards.forEach((entry, index) => {
      const pos = spread.positions[index];
      lines.push(
        `- ${pos.label}：${entry.card.name}（${entry.card.en}），${TarotReading.orientationText(entry.orientation)}`
      );
    });
    lines.push("请结合以上牌面与用户问题，输出结构化中文解读。");
    return lines.join("\n");
  }

  /**
   * 请求 AI 解读；任何异常都回退到兜底解读。
   * @returns {Promise<{source: 'ai'|'fallback', text: string, note?: string}>}
   */
  async function interpret(question, spreadKey, cards) {
    const settings = TarotSettings.load();
    const fallbackText = TarotReading.buildFallback(spreadKey, cards);

    const configured = settings.baseUrl && settings.apiKey && settings.model;
    if (!configured) {
      return { source: "fallback", text: fallbackText, note: "未配置 AI 接口，使用内置静态解读" };
    }

    const endpoint = normalizeBaseUrl(settings.baseUrl) + "/chat/completions";
    const messages = [
      {
        role: "system",
        content:
          "你是一位专业、温柔且客观的塔罗解读师。根据用户提出的问题与抽得的牌（含牌位、牌名、正位/逆位）给出结构化中文解读。只基于牌面信息，不做确定性预言，不恐吓用户；语言克制、温暖、有建设性。输出 Markdown：先按牌位分节解读（每节包含牌名、正逆位、牌义与对该问题的启示），最后一节标题为「综合建议」，给出 2-3 条可执行的建议。"
      },
      { role: "user", content: buildUserPrompt(question, spreadKey, cards) }
    ];

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${settings.apiKey}`
        },
        body: JSON.stringify({
          model: settings.model,
          messages,
          temperature: 0.7,
          stream: false
        }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (!resp.ok) {
        return { source: "fallback", text: fallbackText, note: `AI 接口返回 ${resp.status}，已回退到静态解读` };
      }
      const data = await resp.json();
      const content =
        data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!content || typeof content !== "string") {
        return { source: "fallback", text: fallbackText, note: "AI 返回内容为空，已回退到静态解读" };
      }
      return { source: "ai", text: content.trim(), note: "AI 解读" };
    } catch (err) {
      const reason = err && err.name === "AbortError" ? "请求超时" : "网络请求失败";
      return { source: "fallback", text: fallbackText, note: `${reason}，已回退到静态解读` };
    }
  }

  return { interpret };
})();
