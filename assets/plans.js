/* The "$10 tier" comparison shown at the bottom of the page.
 * Facts and figures were compiled in December 2026 from the user's own research;
 * the page carries a "confirm on the official site" line because these change often. */
window.SPEEDTEST_PLANS = {
  en: {
    title: 'The $10 tier, side by side',
    updated: 'Compiled in December 2026. Prices and quotas change often — always confirm on the official site before you buy.',
    cols: { plan: 'Plan', price: 'Monthly', pros: 'Strengths', cons: 'Limits', api: 'Third-party use' },
    rows: [
      { name: 'OpenCode Go', price: '$10', pros: 'Transparent billing, up to $200/month of GLM-5.3 quota', cons: 'Slower late at night', api: 'Works directly inside third-party coding agents — Codex, Claude Code and more' },
      { name: 'CommandCode GOAT', price: '$10', pros: 'Fast during the day, lots of models (65 counted)', cons: 'Occasional rate limits (429) — set up automatic retries', api: 'Own CLI plus API access included' },
      { name: 'OpenKodo Go', price: '$9.9', pros: 'High quota per 5-hour window ($25), strong for short sprints', cons: 'Occasional server errors (503), documentation still uneven', api: 'Vendor-standard APIs — third-party agents connect directly' },
      { name: 'OpenDesign Go', price: '$10', pros: 'Relatively more quota during weekday peaks', cons: 'Billed at peak rates around the clock — nights and weekends cost more', api: 'Quota is used within the OpenDesign workspace' },
      { name: 'ClinePass', price: '$9.99', pros: '2–5× the usage of standard API limits, tight Cline integration', cons: 'New platform, track record still short', api: 'Only inside Cline (extension and CLI)' }
    ],
    peak: '⚠️ DeepSeek and similar models cost more during Chinese working hours (9:00–12:00 and 14:00–18:00 Beijing time) and less at night and on weekends. Most plans follow this rule — OpenDesign Go is the exception and bills at peak rates around the clock.'
  },

  fr: {
    title: 'L’offre à 10 $, côte à côte',
    updated: 'Compilation de décembre 2026. Les prix et les quotas changent souvent — vérifiez toujours sur le site officiel avant d’acheter.',
    cols: { plan: 'Offre', price: 'Par mois', pros: 'Points forts', cons: 'Limites', api: 'Agents tiers' },
    rows: [
      { name: 'OpenCode Go', price: '10 $', pros: 'Facturation transparente, jusqu’à 200 $/mois de quota GLM-5.3', cons: 'Plus lent tard le soir', api: 'S’utilise directement dans les agents de codage tiers — Codex, Claude Code et plus' },
      { name: 'CommandCode GOAT', price: '10 $', pros: 'Rapide en journée, beaucoup de modèles (65 recensés)', cons: 'Limitations occasionnelles (429) — prévoyez des relances automatiques', api: 'CLI maison et accès API inclus' },
      { name: 'OpenKodo Go', price: '9,90 $', pros: 'Quota élevé par fenêtre de 5 heures (25 $), fort pour les sprints courts', cons: 'Erreurs serveur occasionnelles (503), documentation encore inégale', api: 'API aux standards des fournisseurs — les agents tiers s’y connectent directement' },
      { name: 'OpenDesign Go', price: '10 $', pros: 'Quota relativement plus important aux heures de pointe en semaine', cons: 'Facturé au tarif de pointe jour et nuit — nuits et week-ends coûtent plus cher', api: 'Quota utilisable dans l’espace OpenDesign uniquement' },
      { name: 'ClinePass', price: '9,99 $', pros: '2 à 5× les limites d’une API standard, intégration Cline étroite', cons: 'Plateforme récente, parcours encore court', api: 'Uniquement dans Cline (extension et CLI)' }
    ],
    peak: '⚠️ DeepSeek et les modèles similaires coûtent plus cher aux heures de travail chinoises (9h–12h et 14h–18h, heure de Pékin) et moins la nuit et le week-end. La plupart des offres suivent cette règle — OpenDesign Go fait exception et facture le tarif de pointe en continu.'
  },

  de: {
    title: 'Die 10-$-Klasse im Vergleich',
    updated: 'Zusammengestellt im Dezember 2026. Preise und Kontingente ändern sich oft – vor dem Kauf immer auf der offiziellen Seite nachprüfen.',
    cols: { plan: 'Tarif', price: 'Pro Monat', pros: 'Stärken', cons: 'Grenzen', api: 'Drittanbieter' },
    rows: [
      { name: 'OpenCode Go', price: '10 $', pros: 'Transparente Abrechnung, bis zu 200 $/Monat GLM-5.3-Kontingent', cons: 'Spät abends langsamer', api: 'Funktioniert direkt in Drittanbieter-Coding-Agenten – Codex, Claude Code und mehr' },
      { name: 'CommandCode GOAT', price: '10 $', pros: 'Tagsüber schnell, viele Modelle (65 gezählt)', cons: 'Gelegentliche Drosselungen (429) – automatische Wiederholungen einrichten', api: 'Eigene CLI plus API-Zugang inklusive' },
      { name: 'OpenKodo Go', price: '9,90 $', pros: 'Hohes Kontingent pro 5-Stunden-Fenster (25 $), stark für kurze Sprints', cons: 'Gelegentliche Serverfehler (503), Dokumentation noch lückenhaft', api: 'APIs im Anbieterstandard – Drittanbieter-Agenten verbinden sich direkt' },
      { name: 'OpenDesign Go', price: '10 $', pros: 'Relativ mehr Kontingent an Wochentagsspitzen', cons: 'Rund um die Uhr Spitzenpreise – Nächte und Wochenenden kosten mehr', api: 'Kontingent nur im OpenDesign-Workspace nutzbar' },
      { name: 'ClinePass', price: '9,99 $', pros: '2–5× das Limit einer Standard-API, enge Cline-Integration', cons: 'Neue Plattform, noch kurze Erfolgsbilanz', api: 'Nur in Cline (Erweiterung und CLI)' }
    ],
    peak: '⚠️ DeepSeek und ähnliche Modelle kosten zu den chinesischen Arbeitszeiten (9–12 Uhr und 14–18 Uhr Peking-Zeit) mehr, nachts und am Wochenende weniger. Die meisten Tarife folgen dieser Regel – OpenDesign Go ist die Ausnahme und rechnet durchgehend Spitzenpreise ab.'
  },

  zh: {
    title: '10 美元档套餐对比',
    updated: '整理于 2026 年 12 月。价格与额度变化很快，购买前请以各官网为准。',
    cols: { plan: '套餐', price: '月费', pros: '核心优势', cons: '主要限制', api: 'API / 第三方' },
    rows: [
      { name: 'OpenCode Go', price: '$10', pros: '账单透明，GLM-5.3 额度高达 $200/月', cons: '深夜速度下降', api: '可直接在第三方编码智能体里用（Codex、Claude Code 等）' },
      { name: 'CommandCode GOAT', price: '$10', pros: '白天速度快，模型数量多（实测 65 款）', cons: '偶发限流（429），需配置自动重试', api: '自家 CLI，含 API 访问' },
      { name: 'OpenKodo Go', price: '$9.9', pros: '5 小时窗口额度高（$25），短时冲刺强', cons: '偶发服务错误（503），文档一致性欠佳', api: '提供厂商标准 API，第三方智能体可直接接入' },
      { name: 'OpenDesign Go', price: '$10', pros: '工作日高峰时段额度相对更多', cons: '全天按高峰价扣费，夜间/周末成本高', api: '额度仅在 OpenDesign 内使用' },
      { name: 'ClinePass', price: '$9.99', pros: '用量达标准 API 的 2–5 倍，与 Cline 生态结合紧密', cons: '新平台，稳定性有待观察', api: '仅限 Cline（插件与 CLI）内使用' }
    ],
    peak: '⚠️ DeepSeek 等模型在工作日白天（北京时间 9–12 点、14–18 点）为高峰时段，价格较高；夜间和周末为闲时，价格较低。多数套餐遵循此规则，OpenDesign Go 是例外——全天按高峰价扣费。'
  },

  ja: {
    title: '10ドル帯のプラン比較',
    updated: '2026年12月時点の整理です。価格と容量は変動が多いので、購入前に必ず公式サイトで確認してください。',
    cols: { plan: 'プラン', price: '月額', pros: '強み', cons: '制限', api: 'サードパーティ利用' },
    rows: [
      { name: 'OpenCode Go', price: '$10', pros: '課金が透明で、GLM-5.3の容量が最大$200/月', cons: '深夜は速度が落ちる', api: 'CodexやClaude Codeなど、サードパーティ製コーディングエージェントでそのまま利用可' },
      { name: 'CommandCode GOAT', price: '$10', pros: '日中が速く、モデル数が多い（実測65種）', cons: '時々レート制限（429）。自動リトライの設定を', api: '自社CLI＋APIアクセス付き' },
      { name: 'OpenKodo Go', price: '$9.9', pros: '5時間ウィンドウの容量が高い（$25）。短時間の集中に強い', cons: '時々サーバーエラー（503）。ドキュメントの整合性はまだ不安定', api: 'ベンダー標準APIを提供。サードパーティ製エージェントも直接接続可' },
      { name: 'OpenDesign Go', price: '$10', pros: '平日のピーク時間帯は容量が多め', cons: '終日ピーク単価で課金。夜間・週末は割高', api: '容量はOpenDesignワークスペース内でのみ利用可' },
      { name: 'ClinePass', price: '$9.99', pros: '標準APIの2〜5倍の利用量。Clineとの親和性が高い', cons: '新しいプラットフォームで、安定性はこれから', api: 'Cline（拡張機能とCLI）内のみ' }
    ],
    peak: '⚠️ DeepSeekなどは、中国の勤務時間帯（北京時間9〜12時、14〜18時）はピーク料金で高く、夜間と週末は安くなります。ほとんどのプランがこのルールに従いますが、OpenDesign Goは例外で、終日ピーク単価で課金されます。'
  }
};
