(function(global) {
  const FEDERAL_TAX_DATA = {
    2024: {
      single: {
        federal: [[11600, 0.10], [47150, 0.12], [100525, 0.22], [191950, 0.24], [243725, 0.32], [609350, 0.35], [Infinity, 0.37]],
        standardDeduction: 14600
      },
      mfs: {
        federal: [[11600, 0.10], [47150, 0.12], [100525, 0.22], [191950, 0.24], [243725, 0.32], [365600, 0.35], [Infinity, 0.37]],
        standardDeduction: 14600
      },
      mfj: {
        federal: [[23200, 0.10], [94300, 0.12], [201050, 0.22], [383900, 0.24], [487450, 0.32], [731200, 0.35], [Infinity, 0.37]],
        standardDeduction: 29200
      },
      childTaxCredit: 2000,
      salt: {
        defaultCap: 10000,
        mfsCap: 5000,
        defaultFloor: 10000,
        mfsFloor: 5000,
        defaultPhaseoutStart: null,
        mfsPhaseoutStart: null,
        phaseoutRate: 0
      },
      contributionLimits: {
        workplacePlan: 23000,
        hsaFamily: 8300,
        ira: 7000
      },
      fica: {
        socialSecurityWageBase: 168600
      }
    },
    2025: {
      single: {
        federal: [[11925, 0.10], [48475, 0.12], [103350, 0.22], [197300, 0.24], [250525, 0.32], [626350, 0.35], [Infinity, 0.37]],
        standardDeduction: 15750
      },
      mfs: {
        federal: [[11925, 0.10], [48475, 0.12], [103350, 0.22], [197300, 0.24], [250525, 0.32], [375800, 0.35], [Infinity, 0.37]],
        standardDeduction: 15750
      },
      mfj: {
        federal: [[23850, 0.10], [96950, 0.12], [206700, 0.22], [394600, 0.24], [501050, 0.32], [751600, 0.35], [Infinity, 0.37]],
        standardDeduction: 31500
      },
      childTaxCredit: 2200,
      salt: {
        defaultCap: 40000,
        mfsCap: 20000,
        defaultFloor: 10000,
        mfsFloor: 5000,
        defaultPhaseoutStart: 500000,
        mfsPhaseoutStart: 250000,
        phaseoutRate: 0.30
      },
      contributionLimits: {
        workplacePlan: 23500,
        hsaFamily: 8550,
        ira: 7000
      },
      fica: {
        socialSecurityWageBase: 176100
      }
    },
    2026: {
      single: {
        federal: [[12400, 0.10], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [640600, 0.35], [Infinity, 0.37]],
        standardDeduction: 16100
      },
      mfs: {
        federal: [[12400, 0.10], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [384350, 0.35], [Infinity, 0.37]],
        standardDeduction: 16100
      },
      mfj: {
        federal: [[24800, 0.10], [100800, 0.12], [211400, 0.22], [403550, 0.24], [512450, 0.32], [768700, 0.35], [Infinity, 0.37]],
        standardDeduction: 32200
      },
      childTaxCredit: 2200,
      salt: {
        defaultCap: 40400,
        mfsCap: 20200,
        defaultFloor: 10000,
        mfsFloor: 5000,
        defaultPhaseoutStart: 505000,
        mfsPhaseoutStart: 252500,
        phaseoutRate: 0.30
      },
      contributionLimits: {
        workplacePlan: 24500,
        hsaFamily: 8750,
        ira: 7500
      },
      fica: {
        socialSecurityWageBase: 184500
      }
    }
  };

  const CALIFORNIA_TAX_DATA = {
    2024: {
      brackets: {
        single: [[10756, 0.01], [25499, 0.02], [40245, 0.04], [55866, 0.06], [70606, 0.08], [360659, 0.093], [432787, 0.103], [721314, 0.113], [Infinity, 0.123]],
        mfs: [[10756, 0.01], [25499, 0.02], [40245, 0.04], [55866, 0.06], [70606, 0.08], [360659, 0.093], [432787, 0.103], [721314, 0.113], [Infinity, 0.123]],
        mfj: [[21512, 0.01], [50998, 0.02], [80490, 0.04], [111732, 0.06], [141212, 0.08], [721318, 0.093], [865574, 0.103], [1442628, 0.113], [Infinity, 0.123]]
      },
      standardDeduction: {
        single: 5540,
        mfs: 5540,
        mfj: 11080
      },
      dependentExemptionCredit: 461,
      personalExemptionCredit: { single: 149, mfs: 149, mfj: 298 },
      mentalHealthTax: { threshold: 1000000, rate: 0.01 },
      sdiRate: 0.011
    },
    2025: {
      brackets: {
        single: [[11079, 0.01], [26264, 0.02], [41452, 0.04], [57542, 0.06], [72724, 0.08], [371479, 0.093], [445771, 0.103], [742953, 0.113], [Infinity, 0.123]],
        mfs: [[11079, 0.01], [26264, 0.02], [41452, 0.04], [57542, 0.06], [72724, 0.08], [371479, 0.093], [445771, 0.103], [742953, 0.113], [Infinity, 0.123]],
        mfj: [[22158, 0.01], [52528, 0.02], [82904, 0.04], [115084, 0.06], [145448, 0.08], [742958, 0.093], [891542, 0.103], [1485906, 0.113], [Infinity, 0.123]]
      },
      standardDeduction: {
        single: 5706,
        mfs: 5706,
        mfj: 11412
      },
      dependentExemptionCredit: 475,
      personalExemptionCredit: { single: 153, mfs: 153, mfj: 306 },
      mentalHealthTax: { threshold: 1000000, rate: 0.01 },
      sdiRate: 0.012
    }
  };

  global.WealthHQTaxData = {
    FEDERAL_TAX_DATA,
    CALIFORNIA_TAX_DATA
  };
})(typeof window !== 'undefined' ? window : globalThis);
