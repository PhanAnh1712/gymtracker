/**
 * Body Anthropometric & Athletic Analysis Utility
 * Computes scientific ratios (WHtR, V-Taper / Hourglass, Foot dimensions & Base Stability, 
 * Upper/Lower muscle balance) based on body measurements and athlete profile.
 */

export interface BodyAnalysisInput {
  height?: number | null; // cm
  weight?: number | null; // kg
  gender?: string | null; // 'male' | 'female' | other
  chest?: number | null; // cm
  waist?: number | null; // cm
  hips?: number | null; // cm
  biceps?: number | null; // cm
  thigh?: number | null; // cm
  foot_length?: number | null; // cm
  foot_width?: number | null; // cm
  calf?: number | null; // cm
  shoulders?: number | null; // cm
  lang?: string; // 'vi' | 'en'
}

export interface BodyAnalysisResult {
  hasSufficientData: boolean;
  // 1. WHtR (Waist to Height Ratio)
  whtr?: {
    value: number;
    label: string;
    status: 'optimal' | 'lean' | 'moderate' | 'elevated';
    desc: string;
  };
  // 2. V-Taper / Hourglass Ratio
  vTaper?: {
    ratio: number;
    label: string;
    scorePercent: number; // 0 - 100
    formulaUsed: string;
    desc: string;
  };
  // 3. WHR (Waist to Hip Ratio)
  whr?: {
    value: number;
    label: string;
    status: 'good' | 'average' | 'elevated';
    desc: string;
  };
  // 4. Foot contact area & Base of Support
  footRatio?: {
    length: number;
    width?: number | null;
    ratioPercent: number; // e.g. 15.1% of height
    widthRatioPercent?: number | null; // width / length %
    contactAreaCm2?: number | null; // estimated surface contact cm2
    label: string;
    stabilityType: 'wide_base' | 'balanced' | 'compact';
    biomechanicsDesc: string;
    squatTip: string;
  };
  // 5. Upper / Lower Symmetry
  upperLowerBalance?: {
    ratio: number;
    label: string;
    desc: string;
  };
  // 6. Arm / Height index
  armPotential?: {
    ratioPercent: number;
    label: string;
  };
  // 7. Curated athletic summary
  insights: string[];
}

export function analyzeBodyMetrics(input: BodyAnalysisInput): BodyAnalysisResult {
  const {
    height,
    weight,
    gender,
    chest,
    waist,
    hips,
    biceps,
    thigh,
    foot_length,
    foot_width,
    calf,
    shoulders,
    lang = 'vi',
  } = input;

  const isVi = lang === 'vi';
  const isFemale = gender === 'female' || gender === 'nữ' || gender === 'nu';

  const hasCore = Boolean(
    (waist && waist > 0) ||
    (chest && chest > 0) ||
    (hips && hips > 0) ||
    (foot_length && foot_length > 0)
  );

  if (!hasCore) {
    return {
      hasSufficientData: false,
      insights: [
        isVi
          ? 'Nhập các số đo cơ bản để kích hoạt hệ thống phân tích thể trạng.'
          : 'Log measurements to unlock physique analytics.',
      ],
    };
  }

  const result: BodyAnalysisResult = {
    hasSufficientData: true,
    insights: [],
  };

  // ----------------------------------------------------
  // 1. Waist-to-Height Ratio (WHtR) - Gold standard for leanness
  // ----------------------------------------------------
  if (waist && waist > 0 && height && height > 0) {
    const val = Number((waist / height).toFixed(3));
    let status: 'optimal' | 'lean' | 'moderate' | 'elevated' = 'optimal';
    let label = isVi ? 'Chuẩn thể thao' : 'Athletic Ideal';
    let desc = isVi 
      ? 'Vòng bụng gọn, tỷ lệ cơ/mỡ cân đối.'
      : 'Optimal waist leanness.';

    if (val < 0.43) {
      status = 'lean';
      label = isVi ? 'Rất săn chắc' : 'Very Lean';
      desc = isVi 
        ? 'Mỡ vùng bụng thấp, độ nét cơ rõ.'
        : 'Very low central adiposity.';
    } else if (val >= 0.50 && val < 0.55) {
      status = 'moderate';
      label = isVi ? 'Cần siết nhẹ' : 'Moderate';
      desc = isVi 
        ? 'Nên kiểm soát calo và tăng vận động.'
        : 'Slight caloric deficit recommended.';
    } else if (val >= 0.55) {
      status = 'elevated';
      label = isVi ? 'Giảm mỡ bụng' : 'Above Target';
      desc = isVi 
        ? 'Ưu tiên thâm hụt calo và cardio đều đặn.'
        : 'Focus on conditioning and caloric deficit.';
    }

    result.whtr = { value: val, label, status, desc };
  }

  // ----------------------------------------------------
  // 2. V-Taper / Hourglass Aesthetic Ratio
  // ----------------------------------------------------
  if (isFemale) {
    if (waist && waist > 0 && hips && hips > 0) {
      const whrVal = Number((waist / hips).toFixed(2));
      let label = isVi ? 'Đồng hồ cát' : 'Hourglass Curve';
      let score = 90;
      let desc = isVi 
        ? 'Tỷ lệ eo và hông hài hòa, cân đối.'
        : 'Classic athletic hourglass silhouette.';

      if (whrVal <= 0.72) {
        label = isVi ? 'Chuẩn đồng hồ cát' : 'Strong Hourglass';
        score = 98;
        desc = isVi 
          ? 'Thắt eo sâu, tỷ lệ hông - eo nổi bật.'
          : 'High waist taper, prominent hip-to-waist contrast.';
      } else if (whrVal > 0.80) {
        label = isVi ? 'Dáng thẳng' : 'Athletic Linear';
        score = 75;
        desc = isVi 
          ? 'Khung người vững, nên tập thêm mông.'
          : 'Glute hypertrophy focus will enhance curve.';
      }

      result.vTaper = {
        ratio: whrVal,
        label,
        scorePercent: score,
        formulaUsed: isVi ? 'Eo / Mông' : 'Waist / Hips',
        desc,
      };
    }
  } else {
    if (waist && waist > 0) {
      if (shoulders && shoulders > 0) {
        const ratio = Number((shoulders / waist).toFixed(2));
        let label = isVi ? 'V-Taper vừa' : 'Moderate V-Taper';
        let score = 75;
        let desc = isVi 
          ? 'Khung thân đều đặn, nên tập thêm cơ xô.'
          : 'Solid baseline, focus on lat width.';

        if (ratio >= 1.618) {
          label = isVi ? 'Tỷ lệ vàng' : 'Golden Ratio';
          score = 100;
          desc = isVi 
            ? 'Vai rộng nổi bật trên vòng eo săn chắc.'
            : 'Wide shoulder caps over a trim waist.';
        } else if (ratio >= 1.45) {
          label = isVi ? 'V-Taper rõ' : 'Strong V-Taper';
          score = 90;
          desc = isVi 
            ? 'Xô lưng và ngực rộng, khuôn chữ V rõ.'
            : 'Pronounced back taper and chest fullness.';
        }

        result.vTaper = {
          ratio,
          label,
          scorePercent: score,
          formulaUsed: isVi ? 'Vai / Eo' : 'Shoulders / Waist',
          desc,
        };
      } else if (chest && chest > 0) {
        const ratio = Number((chest / waist).toFixed(2));
        let label = isVi ? 'Cân đối' : 'Balanced Build';
        let score = 78;
        let desc = isVi 
          ? 'Ngực và eo cân đối, tiếp tục tăng tạ.'
          : 'Good chest-to-waist separation.';

        if (ratio >= 1.40) {
          label = isVi ? 'V-Taper chuẩn' : 'Aesthetic V-Taper';
          score = 96;
          desc = isVi 
            ? 'Ngực nở kết hợp eo gọn tạo dáng chữ V.'
            : 'Expanded ribcage over a tapered waist.';
        } else if (ratio >= 1.28) {
          label = isVi ? 'Thể thao' : 'Athletic V-Taper';
          score = 88;
          desc = isVi 
            ? 'Thân trên dày dặn, tỷ lệ thẩm mỹ tốt.'
            : 'Thick upper torso with clear taper.';
        }

        result.vTaper = {
          ratio,
          label,
          scorePercent: score,
          formulaUsed: isVi ? 'Ngực / Eo' : 'Chest / Waist',
          desc,
        };
      }
    }
  }

  // ----------------------------------------------------
  // 3. Foot Proportions (Length x Width) & Base of Support
  // ----------------------------------------------------
  if (foot_length && foot_length > 0) {
    const ratioPercent = height && height > 0 
      ? Number(((foot_length / height) * 100).toFixed(1))
      : 15.0;

    let widthRatioPercent: number | null = null;
    let contactAreaCm2: number | null = null;
    if (foot_width && foot_width > 0) {
      widthRatioPercent = Number(((foot_width / foot_length) * 100).toFixed(1));
      // Elliptical footprint approximation for sole contact area
      contactAreaCm2 = Math.round(foot_length * foot_width * 0.73);
    }

    let label = isVi ? 'Chân đế chuẩn' : 'Balanced Base';
    let stabilityType: 'wide_base' | 'balanced' | 'compact' = 'balanced';
    let biomechanicsDesc = isVi 
      ? 'Độ dài bàn chân đạt chuẩn, cổ chân linh hoạt.'
      : 'Normative foot stature, optimal lever arm.';
    let squatTip = isVi 
      ? 'Squat: Mở mũi chân 20°–30° giữ vững trọng tâm.'
      : 'Squat: 20°–30° toe flare centers load.';

    // Evaluate based on length ratio and width ratio
    const isWideFoot = (widthRatioPercent !== null && widthRatioPercent >= 39.5) || ratioPercent >= 15.4;
    const isNarrowFoot = (widthRatioPercent !== null && widthRatioPercent < 37.0) || ratioPercent < 14.5;

    if (isWideFoot) {
      stabilityType = 'wide_base';
      label = isVi ? 'Chân đế lớn' : 'Wide Base';
      biomechanicsDesc = isVi 
        ? (foot_width 
            ? `Bề ngang rộng (${foot_length}×${foot_width}cm, ~${contactAreaCm2}cm²), bám sàn rất vững.`
            : 'Diện tích tiếp xúc rộng, trụ vững khi gánh nặng.')
        : 'Broad contact area provides high stability.';
      squatTip = isVi 
        ? 'Lợi thế Squat/Deadlift nặng: Truyền lực thẳng ổn định.'
        : 'Ideal for heavy squats & deadlifts.';
    } else if (isNarrowFoot) {
      stabilityType = 'compact';
      label = isVi ? 'Đòn bẩy gọn' : 'Compact Lever';
      biomechanicsDesc = isVi 
        ? (foot_width 
            ? `Bàn chân gọn (${foot_length}×${foot_width}cm), phát lực cổ chân nhanh.`
            : 'Đòn bẩy ngắn, phát lực đẩy nhanh nhẹn.')
        : 'Short lever arm promotes quick propulsion.';
      squatTip = isVi 
        ? 'Squat sâu: Chú ý gập cổ chân hoặc kê nhẹ gót.'
        : 'Deep squats: Focus on ankle mobility.';
    }

    result.footRatio = {
      length: foot_length,
      width: foot_width || null,
      ratioPercent,
      widthRatioPercent,
      contactAreaCm2,
      label,
      stabilityType,
      biomechanicsDesc,
      squatTip,
    };
  }

  // ----------------------------------------------------
  // 4. Waist-to-Hip Ratio (WHR)
  // ----------------------------------------------------
  if (waist && waist > 0 && hips && hips > 0) {
    const val = Number((waist / hips).toFixed(2));
    const threshold = isFemale ? 0.80 : 0.90;
    const status = val <= threshold ? 'good' : 'elevated';
    const label = status === 'good'
      ? (isVi ? 'Phân bổ chuẩn' : 'Optimal Waist-to-Hip')
      : (isVi ? 'Cần cải thiện' : 'Elevated Ratio');
    const desc = status === 'good'
      ? (isVi ? 'Tỷ lệ mỡ nội tạng thấp, hông và eo cân đối khỏe mạnh.' : 'Favorable visceral fat distribution.')
      : (isVi ? 'Nên tăng bài tập cơ mông và siết gọn vòng eo.' : 'Recommend glute hypertrophy and core trimming.');

    result.whr = { value: val, label, status, desc };
  }

  // ----------------------------------------------------
  // 5. Upper / Lower Muscular Balance
  // ----------------------------------------------------
  if (chest && chest > 0 && thigh && thigh > 0) {
    const upperMeasure = chest + (biceps ? biceps * 1.5 : 0);
    const lowerMeasure = (thigh * 1.6) + (calf ? calf * 0.8 : 0);
    const balanceRatio = Number((upperMeasure / lowerMeasure).toFixed(2));

    let label = isVi ? 'Cân đối' : 'Proportional';
    let desc = isVi 
      ? 'Khối lượng thân trên và thân dưới hài hòa.'
      : 'Harmonious upper and lower mass.';

    if (balanceRatio > 1.15) {
      label = isVi ? 'Thân trên trội' : 'Upper Dominant';
      desc = isVi 
        ? 'Thân trên dày, nên tăng thêm bài tập chân.'
        : 'Upper mass leads; add leg volume.';
    } else if (balanceRatio < 0.88) {
      label = isVi ? 'Thân dưới trội' : 'Lower Dominant';
      desc = isVi 
        ? 'Thân dưới khỏe, đẩy mạnh thêm ngực và lưng.'
        : 'Strong lower base; elevate upper volume.';
    }

    result.upperLowerBalance = {
      ratio: balanceRatio,
      label,
      desc,
    };
  }

  // ----------------------------------------------------
  // 6. Arm Potential
  // ----------------------------------------------------
  if (biceps && biceps > 0 && height && height > 0) {
    const armRatio = Number(((biceps / height) * 100).toFixed(1));
    let label = isVi ? 'Bắp tay tiêu chuẩn' : 'Standard Arm Stature';
    if (armRatio >= 22.5) {
      label = isVi ? 'Bắp tay dày dặn' : 'Massive Arm Profile';
    } else if (armRatio >= 20.0) {
      label = isVi ? 'Bắp tay săn chắc' : 'Athletic Defined Arms';
    }
    result.armPotential = { ratioPercent: armRatio, label };
  }

  // ----------------------------------------------------
  // 7. Single Punchy Key Athletic Takeaway
  // ----------------------------------------------------
  const insights: string[] = [];
  if (result.vTaper) {
    insights.push(
      isVi
        ? `${result.vTaper.formulaUsed}: ${result.vTaper.ratio} (${result.vTaper.label}) — ${result.vTaper.desc}`
        : `${result.vTaper.formulaUsed}: ${result.vTaper.ratio} (${result.vTaper.label}).`
    );
  }
  if (result.footRatio) {
    insights.push(
      isVi
        ? `Bàn chân ${result.footRatio.length}${result.footRatio.width ? `x${result.footRatio.width}` : ''}cm (${result.footRatio.label}) — ${result.footRatio.squatTip}`
        : `Foot ${result.footRatio.length}cm: ${result.footRatio.label}. ${result.footRatio.squatTip}`
    );
  }
  if (insights.length === 0) {
    insights.push(
      isVi 
        ? 'Số đo đã được lưu thành công. Nhập thêm chiều cao và cân nặng để xem tỷ lệ hoàn chỉnh.'
        : 'Measurements saved. Add height and weight for full proportions.'
    );
  }

  result.insights = insights;
  return result;
}
