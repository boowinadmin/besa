import type { Dictionary } from "./en";

export const sq: Dictionary = {
  meta: {
    title: "BesaEscrow: pagesa të sigurta për krijues dhe klientë shqiptarë",
    description: "Paratë mbahen të sigurta derisa puna të dorëzohet.",
  },
  nav: { language: "Gjuha", signIn: "Hyr" },
  home: {
    eyebrow: "Escrow për Shqipërinë dhe diasporën",
    headline: "Paguhu për punën. Paguaj vetëm për atë që dorëzohet.",
    subhead:
      "Blerësi financon marrëveshjen me transfertë bankare. Ne i mbajmë paratë derisa fushata të dalë live ose puna të dorëzohet, pastaj ia kalojmë shitësit.",
    ctaPrimary: "Fillo një marrëveshje",
    ctaSecondary: "Si funksionon",
    stepsTitle: "Si funksionon",
    steps: [
      { title: "Bini dakord për kushtet", body: "Çmimi, çfarë dorëzohet dhe afati, në një marrëveshje të përbashkët." },
      { title: "Financo me transfertë bankare", body: "IPSA në lekë ose SEPA në euro, me një kod reference unik." },
      { title: "Mirato dhe liro pagesën", body: "Mirato draftin, shiko postimin live dhe paratë lirohen." },
    ],
    feeExampleTitle: "Shembull",
    feeExampleDeal: "Çmimi i marrëveshjes",
    feeExampleFee: "Tarifa e platformës",
    feeExampleTotal: "Blerësi paguan",
  },
  escrow: {
    status: {
      DRAFT: "Draft",
      AWAITING_FUNDING: "Në pritje të pagesës",
      FUNDED: "E financuar",
      IN_PROGRESS: "Në punë",
      DRAFT_SUBMITTED: "Drafti u dorëzua",
      DRAFT_APPROVED: "Drafti u miratua",
      DELIVERED_LIVE_WINDOW: "Live, periudha e shqyrtimit e hapur",
      RELEASED: "E liruar",
      DISPUTED: "Në mosmarrëveshje",
      REFUNDED: "E rimbursuar",
      SPLIT_SETTLED: "E ndarë me marrëveshje",
      CANCELLED: "E anuluar",
    },
  },
  errors: {
    illegalTransition: "Ky veprim nuk lejohet në këtë fazë të marrëveshjes.",
    invalidAmount: "Shkruani një shumë të vlefshme.",
  },
};
