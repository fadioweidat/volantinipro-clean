import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HomePage } from '../src/pages/public/HomePage.jsx';
import { Navbar } from '../src/layouts/public/Navbar.jsx';
import { ServiceDoorToDoorPage, ServiceHandToHandPage, ServiceBusinessPage } from '../src/pages/public/ServicePages.jsx';
import { MilanoLandingPage } from '../src/pages/public/MilanoLandingPage.jsx';
import ServiceCenter from '../src/pages/public/ServiceCenter.jsx';
import QuickQuotePage from '../src/pages/public/QuickQuotePage.jsx';
import ConsultantPage from '../src/pages/public/ConsultantPage.jsx';
import { SupplierLandingPage } from '../src/pages/public/SupplierLandingPage.jsx';
import { LegalPage } from '../src/pages/public/LegalPage.jsx';
import Footer from '../src/components/home/Footer.jsx';
import { PricesPage, CityLandingPage } from '../src/pages/public/SeoLandingPages.jsx';
import { CITY_PAGE_KEYS } from '../src/lib/seo/seoLandingRoutes.js';
import { jsonLdScripts } from '../src/lib/seo/structuredData.js';
import { pageJsonLd } from '../src/layouts/public/SeoMeta.jsx';

/** JSON-LD della pagina come <script> per l'HTML statico (stessa fonte della SPA). */
export const renderJsonLd = (page) => jsonLdScripts(pageJsonLd(page));

const noop = () => {};
const pages = {
  home: () => <HomePage onStart={noop} />,
  'service-door-to-door': () => <ServiceDoorToDoorPage onNav={noop} />,
  'service-hand-to-hand': () => <ServiceHandToHandPage onNav={noop} />,
  'service-business': () => <ServiceBusinessPage onNav={noop} />,
  'milano-landing': () => <MilanoLandingPage onNav={noop} />,
  preventivo: () => <ServiceCenter onNav={noop} />,
  quick: () => <QuickQuotePage onStart={noop} onContact={noop} />,
  consultant: () => <ConsultantPage onStart={noop} />,
  'supplier-landing': () => <SupplierLandingPage onNav={noop} />,
  privacy: () => <LegalPage type="privacy" onNav={noop} />,
  terms: () => <LegalPage type="terms" onNav={noop} />,
  cookie: () => <LegalPage type="cookie" onNav={noop} />,
  prices: () => <PricesPage onNav={noop} />,
  ...Object.fromEntries(CITY_PAGE_KEYS.map((key) => [key, () => <CityLandingPage pageKey={key} onNav={noop} />])),
};

export function renderMarketingPage(page) {
  const Page = pages[page];
  if (!Page) throw new Error(`No public snapshot renderer: ${page}`);
  return renderToStaticMarkup(<>{page !== 'home' && <Navbar onNav={noop} />}<Page />{page !== 'home' && <Footer onNav={noop} />}</>);
}
