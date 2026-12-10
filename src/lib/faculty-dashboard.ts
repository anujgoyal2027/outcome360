export interface AssessmentInput {
  id: string;
  maxMarks: number;
  weightage: number;
  courseOutcomeCode: string;
}

export interface StudentMarkInput {
  studentId: string;
  assessmentId: string;
  marksObtained: number;
}

export interface CoAttainmentItem {
  code: string;
  attainment: number;
}

export interface GradeBucket {
  grade: string;
  range: string;
  count: number;
}

export interface FacultyDashboardMetrics {
  enrolledCount: number;
  classAverage: number;
  overallCoScore: number;
  atRiskCount: number;
  coAttainment: CoAttainmentItem[];
  gradeDistribution: GradeBucket[];
}

/**
 * Computes weighted percentage for each student across all assessments
 * and derives KPIs, CO1-CO5 attainment, and grade distribution buckets.
 */
export function computeFacultyDashboardMetrics(
  studentIds: string[],
  assessments: AssessmentInput[],
  marks: StudentMarkInput[]
): FacultyDashboardMetrics {
  const enrolledCount = studentIds.length;
  if (enrolledCount === 0 || assessments.length === 0) {
    return {
      enrolledCount,
      classAverage: 0,
      overallCoScore: 0,
      atRiskCount: 0,
      coAttainment: ['CO1', 'CO2', 'CO3', 'CO4', 'CO5'].map((code) => ({
        code,
        attainment: 0,
      })),
      gradeDistribution: [
        { grade: 'O', range: '90-100%', count: 0 },
        { grade: 'A+', range: '80-89%', count: 0 },
        { grade: 'A', range: '70-79%', count: 0 },
        { grade: 'B+', range: '60-69%', count: 0 },
        { grade: 'At-Risk', range: '<60%', count: 0 },
      ],
    };
  }

  const assessmentMap = new Map(assessments.map((a) => [a.id, a]));
  const totalWeightage = assessments.reduce((sum, a) => sum + a.weightage, 0) || 100;

  // Group marks by studentId
  const studentTotals = new Map<string, number>();
  for (const id of studentIds) {
    studentTotals.set(id, 0);
  }

  // Group marks by CO code
  const coPercentages = new Map<string, number[]>();
  for (const code of ['CO1', 'CO2', 'CO3', 'CO4', 'CO5']) {
    coPercentages.set(code, []);
  }

  for (const mark of marks) {
    const assessment = assessmentMap.get(mark.assessmentId);
    if (!assessment || assessment.maxMarks <= 0) continue;

    const pct = (mark.marksObtained / assessment.maxMarks) * 100;
    const weighted = (pct * assessment.weightage) / totalWeightage;

    if (studentTotals.has(mark.studentId)) {
      studentTotals.set(
        mark.studentId,
        (studentTotals.get(mark.studentId) ?? 0) + weighted
      );
    }

    const coList = coPercentages.get(assessment.courseOutcomeCode);
    if (coList) {
      coList.push(pct);
    }
  }

  const studentScores = Array.from(studentTotals.values());
  const classAverage =
    Math.round(
      (studentScores.reduce((sum, s) => sum + s, 0) / enrolledCount) * 10
    ) / 10;

  const atRiskCount = studentScores.filter((s) => s < 60).length;

  const coAttainment: CoAttainmentItem[] = ['CO1', 'CO2', 'CO3', 'CO4', 'CO5'].map(
    (code) => {
      const vals = coPercentages.get(code) ?? [];
      const avg =
        vals.length > 0
          ? Math.round((vals.reduce((sum, v) => sum + v, 0) / vals.length) * 10) / 10
          : 0;
      return { code, attainment: avg };
    }
  );

  const nonZeroCos = coAttainment.filter((c) => c.attainment > 0);
  const overallCoScore =
    nonZeroCos.length > 0
      ? Math.round(
          (nonZeroCos.reduce((sum, c) => sum + c.attainment, 0) / nonZeroCos.length) *
            10
        ) / 10
      : 0;

  const gradeDistribution: GradeBucket[] = [
    {
      grade: 'O',
      range: '90-100%',
      count: studentScores.filter((s) => s >= 90).length,
    },
    {
      grade: 'A+',
      range: '80-89%',
      count: studentScores.filter((s) => s >= 80 && s < 90).length,
    },
    {
      grade: 'A',
      range: '70-79%',
      count: studentScores.filter((s) => s >= 70 && s < 80).length,
    },
    {
      grade: 'B+',
      range: '60-69%',
      count: studentScores.filter((s) => s >= 60 && s < 70).length,
    },
    {
      grade: 'At-Risk',
      range: '<60%',
      count: atRiskCount,
    },
  ];

  return {
    enrolledCount,
    classAverage,
    overallCoScore,
    atRiskCount,
    coAttainment,
    gradeDistribution,
  };
}
