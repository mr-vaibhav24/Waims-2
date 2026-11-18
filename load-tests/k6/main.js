import { defaultThresholds, stressThresholds } from './thresholds.js';
import { runCatalogScenario } from './scenarios/catalog.js';
import { runPdpScenario } from './scenarios/pdp.js';
import { runReaderScenario } from './scenarios/reader.js';
import { runSearchScenario } from './scenarios/search.js';
import { runCheckoutScenario } from './scenarios/checkout.js';

export const options = {
  stages: [
    { duration: '30s', target: 25 },  // Warm-up ramp
    { duration: '1m', target: 100 },  // Sustained peak launch load (100 concurrent VUs)
    { duration: '30s', target: 200 }, // Stress spike (2x peak load)
    { duration: '30s', target: 0 },   // Cool-down ramp down
  ],
  thresholds: {
    ...defaultThresholds,
  },
};

export default function () {
  // Traffic distribution weighting representative of academic publishing portal:
  // - 35% Catalog browsing & pagination
  // - 25% Keyword & RAG search
  // - 20% Book PDP & counters
  // - 15% Reader page viewing
  // - 5% Checkout & tax calculations
  const roll = Math.random();

  if (roll < 0.35) {
    runCatalogScenario();
  } else if (roll < 0.60) {
    runSearchScenario();
  } else if (roll < 0.80) {
    runPdpScenario();
  } else if (roll < 0.95) {
    runReaderScenario();
  } else {
    runCheckoutScenario();
  }
}

