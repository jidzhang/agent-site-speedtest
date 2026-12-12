// One-off migration: add the "third-party / API" column to the plans comparison.
import { readFileSync, writeFileSync } from 'node:fs';

function patch(file, pairs) {
  let t = readFileSync(file, 'utf8');
  for (const [from, to, expect] of pairs) {
    const count = t.split(from).length - 1;
    if (count !== expect) {
      console.error(`MISMATCH ${file} [${from.slice(0, 50)}] expected ${expect} found ${count}`);
      process.exit(1);
    }
    t = t.split(from).join(to);
  }
  writeFileSync(file, t);
  console.log('patched', file);
}

// column headers
patch('assets/i18n.js', [
  ["cons: 'Limits', fit: 'Good for' }", "cons: 'Limits', api: 'Third-party use', fit: 'Good for' }", 1],
  ["cons: 'Limites', fit: 'Pour qui' }", "cons: 'Limites', api: 'Agents tiers', fit: 'Pour qui' }", 1],
  ["cons: 'Grenzen', fit: 'Gut für' }", "cons: 'Grenzen', api: 'Drittanbieter', fit: 'Gut für' }", 1],
  ["cons: '主要限制', fit: '适合人群' }", "cons: '主要限制', api: 'API / 第三方', fit: '适合人群' }", 1],
  ["cons: '制限', fit: 'こんな人に' }", "cons: '制限', api: 'サードパーティ利用', fit: 'こんな人に' }", 1],
]);

// cells — anchored on the unique 适合人群/fit text of each row
patch('assets/plans.js', [
  ["fit: 'Daytime coding, heavy GLM use' }", "fit: 'Daytime coding, heavy GLM use', api: 'Works with OpenCode and compatible agents; a standalone API is billed separately' }", 1],
  ["fit: 'Daytime work, likes switching between models' }", "fit: 'Daytime work, likes switching between models', api: 'Own CLI plus API access included' }", 1],
  ["fit: 'Concentrated bursts of work within half a day' }", "fit: 'Concentrated bursts of work within half a day', api: 'Vendor-standard APIs — third-party agents connect directly' }", 1],
  ["fit: 'Mainly weekday daytime use' }", "fit: 'Mainly weekday daytime use', api: 'Quota is used within the OpenDesign workspace' }", 1],
  ["fit: 'Cline users chasing high quotas' }", "fit: 'Cline users chasing high quotas', api: 'Only inside Cline (extension and CLI)' }", 1],

  ["fit: 'Codage de jour, usage intensif de GLM' }", "fit: 'Codage de jour, usage intensif de GLM', api: 'Fonctionne avec OpenCode et les agents compatibles ; API séparée, facturée à l’usage' }", 1],
  ["fit: 'Travail de jour, aime changer de modèle' }", "fit: 'Travail de jour, aime changer de modèle', api: 'CLI maison et accès API inclus' }", 1],
  ["fit: 'Bouffées de travail concentrées sur une demi-journée' }", "fit: 'Bouffées de travail concentrées sur une demi-journée', api: 'API aux standards des fournisseurs — les agents tiers s’y connectent directement' }", 1],
  ["fit: 'Usage surtout diurne en semaine' }", "fit: 'Usage surtout diurne en semaine', api: 'Quota utilisable dans l’espace OpenDesign uniquement' }", 1],
  ["fit: 'Utilisateurs de Cline en quête de gros quotas' }", "fit: 'Utilisateurs de Cline en quête de gros quotas', api: 'Uniquement dans Cline (extension et CLI)' }", 1],

  ["fit: 'Codieren am Tag, intensive GLM-Nutzung' }", "fit: 'Codieren am Tag, intensive GLM-Nutzung', api: 'Funktioniert mit OpenCode und kompatiblen Agenten; eigenständige API wird separat abgerechnet' }", 1],
  ["fit: 'Arbeit am Tag, wechselt gern zwischen Modellen' }", "fit: 'Arbeit am Tag, wechselt gern zwischen Modellen', api: 'Eigene CLI plus API-Zugang inklusive' }", 1],
  ["fit: 'Geballte Arbeitshäppchen innerhalb eines halben Tages' }", "fit: 'Geballte Arbeitshäppchen innerhalb eines halben Tages', api: 'APIs im Anbieterstandard – Drittanbieter-Agenten verbinden sich direkt' }", 1],
  ["fit: 'Vornehmlich tagsüber unter der Woche' }", "fit: 'Vornehmlich tagsüber unter der Woche', api: 'Kontingent nur im OpenDesign-Workspace nutzbar' }", 1],
  ["fit: 'Cline-Nutzer mit Anspruch auf hohe Kontingente' }", "fit: 'Cline-Nutzer mit Anspruch auf hohe Kontingente', api: 'Nur in Cline (Erweiterung und CLI)' }", 1],

  ["fit: '白天写代码、重度使用 GLM 模型' }", "fit: '白天写代码、重度使用 GLM 模型', api: '可接入 OpenCode 及兼容智能体；独立 API 按量另付' }", 1],
  ["fit: '白天主力工作，喜欢切换模型' }", "fit: '白天主力工作，喜欢切换模型', api: '自家 CLI，含 API 访问' }", 1],
  ["fit: '半天内集中高强度修改代码' }", "fit: '半天内集中高强度修改代码', api: '提供厂商标准 API，第三方智能体可直接接入' }", 1],
  ["fit: '主要在工作日白天使用' }", "fit: '主要在工作日白天使用', api: '额度仅在 OpenDesign 内使用' }", 1],
  ["fit: '追求高额度、使用 Cline 智能体的用户' }", "fit: '追求高额度、使用 Cline 智能体的用户', api: '仅限 Cline（插件与 CLI）内使用' }", 1],

  ["fit: '日中にコーディングし、GLMを多用する人' }", "fit: '日中にコーディングし、GLMを多用する人', api: 'OpenCodeおよび互換エージェントで利用可。単体APIは従量課金が別' }", 1],
  ["fit: '日中がメインで、モデルを切り替えたい人' }", "fit: '日中がメインで、モデルを切り替えたい人', api: '自社CLI＋APIアクセス付き' }", 1],
  ["fit: '半日以内に集中して作業する人' }", "fit: '半日以内に集中して作業する人', api: 'ベンダー標準APIを提供。サードパーティ製エージェントも直接接続可' }", 1],
  ["fit: '平日の日中が中心の使い方' }", "fit: '平日の日中が中心の使い方', api: '容量はOpenDesignワークスペース内でのみ利用可' }", 1],
  ["fit: '大きな容量を求めるClineユーザー' }", "fit: '大きな容量を求めるClineユーザー', api: 'Cline（拡張機能とCLI）内のみ' }", 1],
]);
console.log('done');
