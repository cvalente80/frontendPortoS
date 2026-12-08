#!/usr/bin/env node
/*
  Create a real HTML entrypoint for every public SPA route.
  GitHub Pages serves these files with HTTP 200 instead of falling back to 404.html.

  Usage:
    SITE_URL=https://ansiaoseguros.pt node scripts/prerender-kristina-og.mjs
*/

import fs from 'node:fs/promises';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');

function normalizeSiteUrl(input) {
  if (!input) return null;
  return input.replace(/\/$/, '');
}

const siteUrl =
  normalizeSiteUrl(process.env.SITE_URL) ||
  normalizeSiteUrl(process.env.VITE_SITE_URL) ||
  'https://ansiaoseguros.pt';

function brandNameForHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (host.includes('aurelio')) return 'Aurélio Seguros';
  if (host.includes('sintraseg') || host.includes('sintra')) return 'Sintra Seguros';
  if (host.includes('pombalseg') || host.includes('pombal')) return 'Pombal Seguros';
  if (host.includes('povoaseg') || host.includes('povoa')) return 'Póvoa Seguros';
  if (host.includes('lisboaseg') || host.includes('lisboa')) return 'Lisboa Seguros';
  if (host.includes('portoseg') || host.includes('porto')) return 'Porto Seguros';
  if (host.includes('vlxinsurance') || host.includes('vlx') || host.includes('vfx')) return 'VFX Seguros';
  return 'Ansião Seguros';
}

let brandName = 'Ansião Seguros';
try {
  brandName = brandNameForHost(new URL(siteUrl).hostname);
} catch {
  // Keep the default for invalid local SITE_URL values.
}

const ogImageAbs = `${siteUrl}/imagens/insurance-background.jpg`;

const publicRoutes = [
  '',
  'produtos',
  'contato',
  'politica-rgpd',
  'produto-auto',
  'produto-vida',
  'produto-saude',
  'produto-habitacao',
  'produto-frota',
  'produto-acidentes-trabalho',
  'produto-responsabilidade-civil-profissional',
  'produto-multirriscos-empresarial',
  'produto-condominio',
  'simulacao-auto',
  'simulacao-vida',
  'simulacao-saude',
  'simulacao-habitacao',
  'simulacao-rc-profissional',
  'simulacao-condominio',
  'kristin',
  'kristin-guia',
  'povoa-auto',
  'noticias',
  'agenda',
];

const metadataByPath = {
  '/pt/kristin': {
    title: `${brandName} | Depressão Kristin — Multirriscos Habitação`,
    description: 'Apoio rápido, orientação e simulação de Multirriscos Habitação para reforçar a proteção do seu lar.',
  },
  '/pt/kristin-guia': {
    title: `${brandName} | Guia pós-tempestade — Depressão Kristin`,
    description: 'Checklist rápido para agir após danos e preparar o contacto com a seguradora.',
  },
  '/en/kristin': {
    title: `${brandName} | Storm Kristin — Home Insurance`,
    description: 'Fast support, guidance and a home insurance quote to strengthen protection for your home.',
  },
  '/en/kristin-guia': {
    title: `${brandName} | Post-storm guide — Storm Kristin`,
    description: 'Quick checklist to act after damage and prepare your insurer contact.',
  },
  '/pt/povoa-auto': {
    title: 'Póvoa Seguros | Seguro Automóvel com descontos extra',
    description: 'Peça a sua simulação de seguro automóvel em Póvoa de Santa Iria com descontos por experiência, vantagens para bons condutores e resposta rápida.',
  },
  '/en/povoa-auto': {
    title: 'Póvoa Seguros | Car insurance with extra savings',
    description: 'Request your car insurance quote in Póvoa de Santa Iria with experience-based discounts, benefits for careful drivers and a fast response.',
  },
};

const aliasRoutes = {
  '/pt/kristina': '/pt/kristin/',
  '/pt/kristina-guia': '/pt/kristin-guia/',
  '/en/kristina': '/en/kristin/',
  '/en/kristina-guia': '/en/kristin-guia/',
};

function withTrailingSlash(routePath) {
  return routePath.endsWith('/') ? routePath : `${routePath}/`;
}

function humanizeSlug(slug) {
  return slug
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function metadataFor(routePath) {
  const custom = metadataByPath[routePath];
  if (custom) return custom;

  const isEnglish = routePath.startsWith('/en');
  const slug = routePath.split('/').filter(Boolean).slice(1).join('/');
  const pageName = slug ? humanizeSlug(slug) : (isEnglish ? 'Insurance' : 'Seguros');

  return isEnglish
    ? {
        title: `${brandName} | ${pageName}`,
        description: `${brandName} — car, life, health, home and business insurance with personalised quotes.`,
      }
    : {
        title: `${brandName} | ${pageName}`,
        description: `${brandName} — Seguros Auto, Vida, Saúde, Habitação e soluções empresariais com propostas personalizadas.`,
      };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function injectOrReplaceMeta(html, key, value, isProperty = false) {
  const attr = isProperty ? 'property' : 'name';
  const pattern = new RegExp(
    `<meta\\s+${attr}="${key}"\\s+content="[^"]*"\\s*\\/?>(\\s*)`,
    'i'
  );
  const metaTag = `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`;
  if (pattern.test(html)) return html.replace(pattern, `${metaTag}$1`);
  return html.replace(/<\/head>/i, `  ${metaTag}\n</head>`);
}

function injectOrReplaceCanonical(html, href) {
  const pattern = /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>(\s*)/i;
  const tag = `<link rel="canonical" href="${escapeHtml(href)}" />`;
  if (pattern.test(html)) return html.replace(pattern, `${tag}$1`);
  return html.replace(/<\/head>/i, `  ${tag}\n</head>`);
}

function injectOrReplaceTitle(html, title) {
  if (/<title>.*?<\/title>/is.test(html)) {
    return html.replace(/<title>.*?<\/title>/is, `<title>${escapeHtml(title)}</title>`);
  }
  return html.replace(/<\/head>/i, `  <title>${escapeHtml(title)}</title>\n</head>`);
}

function injectHreflang(html, hrefs) {
  const withoutOldAlternates = html.replace(
    /<link\s+rel="alternate"\s+hreflang="[^"]+"\s+href="[^"]*"\s*\/?>\s*/gi,
    ''
  );
  const tags = [
    `<link rel="alternate" hreflang="pt-PT" href="${escapeHtml(hrefs.pt)}" />`,
    `<link rel="alternate" hreflang="en-GB" href="${escapeHtml(hrefs.en)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(hrefs.pt)}" />`,
  ].join('\n  ');
  return withoutOldAlternates.replace(/<\/head>/i, `  ${tags}\n</head>`);
}

function absolutizeBaseUrlPlaceholders(html) {
  return html.replaceAll('%BASE_URL%', `${siteUrl}/`);
}

function renderRouteHtml(baseHtml, routePath) {
  const aliasTarget = aliasRoutes[routePath];
  const canonicalPath = aliasTarget || withTrailingSlash(routePath);
  const metadata = metadataFor(aliasTarget ? aliasTarget.replace(/\/$/, '') : routePath);
  const canonical = `${siteUrl}${canonicalPath}`;
  const suffix = routePath.replace(/^\/(?:pt|en)/, '');
  const locale = routePath.startsWith('/en') ? 'en_GB' : 'pt_PT';
  const localeAlt = locale === 'pt_PT' ? 'en_GB' : 'pt_PT';
  let html = absolutizeBaseUrlPlaceholders(baseHtml);

  html = injectOrReplaceTitle(html, metadata.title);
  html = injectOrReplaceMeta(html, 'description', metadata.description);
  html = injectOrReplaceMeta(html, 'og:site_name', brandName, true);
  html = injectOrReplaceMeta(html, 'og:type', 'website', true);
  html = injectOrReplaceMeta(html, 'og:url', canonical, true);
  html = injectOrReplaceMeta(html, 'og:title', metadata.title, true);
  html = injectOrReplaceMeta(html, 'og:description', metadata.description, true);
  html = injectOrReplaceMeta(html, 'og:image', ogImageAbs, true);
  html = injectOrReplaceMeta(html, 'og:locale', locale, true);
  html = injectOrReplaceMeta(html, 'og:locale:alternate', localeAlt, true);
  html = injectOrReplaceMeta(html, 'twitter:card', 'summary_large_image');
  html = injectOrReplaceMeta(html, 'twitter:title', metadata.title);
  html = injectOrReplaceMeta(html, 'twitter:description', metadata.description);
  html = injectOrReplaceMeta(html, 'twitter:image', ogImageAbs);
  if (aliasTarget) {
    html = injectOrReplaceMeta(html, 'robots', 'noindex,follow');
    html = html.replace(
      /<\/head>/i,
      `  <meta http-equiv="refresh" content="0;url=${escapeHtml(canonical)}" />\n  <script>location.replace(${JSON.stringify(canonical)});</script>\n</head>`
    );
  }
  html = injectOrReplaceCanonical(html, canonical);
  html = injectHreflang(html, {
    pt: `${siteUrl}${withTrailingSlash(`/pt${suffix}`)}`,
    en: `${siteUrl}${withTrailingSlash(`/en${suffix}`)}`,
  });

  return html;
}

async function main() {
  const baseIndexPath = path.join(distDir, 'index.html');
  let baseHtml;
  try {
    baseHtml = await fs.readFile(baseIndexPath, 'utf8');
  } catch {
    console.error(`prerender-routes: missing ${baseIndexPath}. Run build first.`);
    process.exit(1);
  }

  const languages = ['pt', 'en'];
  const routePaths = [];
  for (const language of languages) {
    for (const route of publicRoutes) {
      routePaths.push(route ? `/${language}/${route}` : `/${language}`);
    }
  }

  for (const routePath of routePaths) {
    const relativePath = routePath.replace(/^\//, '');
    const outPath = path.join(distDir, relativePath, 'index.html');
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, renderRouteHtml(baseHtml, routePath), 'utf8');
  }

  const aliases = Object.keys(aliasRoutes);
  for (const routePath of aliases) {
    const relativePath = routePath.replace(/^\//, '');
    const outPath = path.join(distDir, relativePath, 'index.html');
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, renderRouteHtml(baseHtml, routePath), 'utf8');
  }

  console.log(`prerender-routes: wrote ${routePaths.length + aliases.length} HTML entrypoints (SITE_URL=${siteUrl})`);
}

main();
