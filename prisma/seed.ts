import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PO_CODES = [
  'PO1', 'PO2', 'PO3', 'PO4', 'PO5', 'PO6',
  'PO7', 'PO8', 'PO9', 'PO10', 'PO11', 'PO12',
];

async function seedSectionData(params: {
  courseCode: string;
  courseTitle: string;
  targetThreshold: number;
  coPoAssignedToId?: string;
  coPoApprovalStatus?: string;
  coPoRemarks?: string | null;
  sectionName: string;
  approvalStatus: string;
  facultyId: string;
  rollPrefix: string;
  studentNames: string[];
  baseScores: number[];
  directives: Array<{
    title: string;
    description: string;
    targetCo: string;
    status: string;
    dueDate: string;
    baselineScore: number;
  }>;
}) {
  const course = await prisma.course.upsert({
    where: { code: params.courseCode },
    update: {
      title: params.courseTitle,
      targetThreshold: params.targetThreshold,
      coPoAssignedToId: params.coPoAssignedToId ?? null,
      coPoApprovalStatus: params.coPoApprovalStatus ?? 'PENDING',
      coPoRemarks: params.coPoRemarks ?? null,
    },
    create: {
      code: params.courseCode,
      title: params.courseTitle,
      credits: 4,
      department: 'Computer Science & Engineering',
      targetThreshold: params.targetThreshold,
      coPoAssignedToId: params.coPoAssignedToId ?? null,
      coPoApprovalStatus: params.coPoApprovalStatus ?? 'PENDING',
      coPoRemarks: params.coPoRemarks ?? null,
    },
  });

  const coDefinitions = [
    { code: 'CO1', description: `Understand core ${params.courseTitle} fundamentals`, bloomLevel: 'Understand' },
    { code: 'CO2', description: `Apply ${params.courseTitle} models to structured problems`, bloomLevel: 'Apply' },
    { code: 'CO3', description: `Analyze algorithmic and system trade-offs`, bloomLevel: 'Analyze' },
    { code: 'CO4', description: `Design scalable solutions using ${params.courseCode} principles`, bloomLevel: 'Create' },
    { code: 'CO5', description: `Evaluate real-world case studies and complexity`, bloomLevel: 'Evaluate' },
  ];

  const outcomes = [];
  for (let coIdx = 0; coIdx < coDefinitions.length; coIdx++) {
    const co = coDefinitions[coIdx];
    const record = await prisma.courseOutcome.upsert({
      where: { courseId_code: { courseId: course.id, code: co.code } },
      update: { description: co.description, bloomLevel: co.bloomLevel },
      create: { ...co, courseId: course.id },
    });
    outcomes.push(record);

    // Seed sample CoPoMapping rows (PO1..PO12, correlation 0..3)
    for (let poIdx = 0; poIdx < PO_CODES.length; poIdx++) {
      const poCode = PO_CODES[poIdx];
      const correlation = (coIdx + poIdx) % 4; // 0, 1, 2, 3
      await prisma.coPoMapping.upsert({
        where: {
          courseOutcomeId_poCode: {
            courseOutcomeId: record.id,
            poCode,
          },
        },
        update: { correlation },
        create: {
          courseOutcomeId: record.id,
          poCode,
          correlation,
        },
      });
    }
  }

  const section = await prisma.section.upsert({
    where: { courseId_name: { courseId: course.id, name: params.sectionName } },
    update: {
      facultyId: params.facultyId,
      academicTerm: '2026-27 Odd',
      approvalStatus: params.approvalStatus,
    },
    create: {
      name: params.sectionName,
      semester: 'Spring 2026',
      academicTerm: '2026-27 Odd',
      approvalStatus: params.approvalStatus,
      courseId: course.id,
      facultyId: params.facultyId,
    },
  });

  // Clear existing section-scoped assessments/directives to keep seed idempotent
  await prisma.assessment.deleteMany({ where: { sectionId: section.id } });
  await prisma.cqiDirective.deleteMany({ where: { sectionId: section.id } });

  const assessmentSpecs = [
    { title: 'Continuous Assessment 1 (CA-1)', type: 'CA1', maxMarks: 30, weightage: 10, coIndex: 0 },
    { title: 'Continuous Assessment 2 (CA-2)', type: 'CA2', maxMarks: 30, weightage: 10, coIndex: 1 },
    { title: 'Continuous Assessment 3 (CA-3)', type: 'CA3', maxMarks: 30, weightage: 10, coIndex: 2 },
    { title: 'Mid-Term Examination (MTE)', type: 'MID_TERM', maxMarks: 50, weightage: 25, coIndex: 3 },
    { title: 'End-Term Examination (ETE)', type: 'END_TERM', maxMarks: 100, weightage: 45, coIndex: 4 },
  ];

  const assessments = [];
  for (const spec of assessmentSpecs) {
    const assessment = await prisma.assessment.create({
      data: {
        title: spec.title,
        type: spec.type,
        maxMarks: spec.maxMarks,
        weightage: spec.weightage,
        sectionId: section.id,
        courseOutcomeId: outcomes[spec.coIndex].id,
      },
    });
    assessments.push(assessment);
  }

  for (let i = 0; i < params.studentNames.length; i++) {
    const rollNumber = `${params.rollPrefix}${String(i + 1).padStart(3, '0')}`;
    const student = await prisma.student.upsert({
      where: { rollNumber },
      update: { fullName: params.studentNames[i], sectionId: section.id },
      create: {
        rollNumber,
        fullName: params.studentNames[i],
        sectionId: section.id,
      },
    });

    const basePct = params.baseScores[i] ?? 75;
    for (let aIdx = 0; aIdx < assessments.length; aIdx++) {
      const assessment = assessments[aIdx];
      const variance = ((i + aIdx) % 5) - 2; // -2 to +2%
      const pct = Math.max(25, Math.min(98, basePct + variance));
      const marksObtained = Math.round(((pct / 100) * assessment.maxMarks) * 10) / 10;

      await prisma.studentMark.upsert({
        where: {
          studentId_assessmentId: {
            studentId: student.id,
            assessmentId: assessment.id,
          },
        },
        update: { marksObtained },
        create: {
          studentId: student.id,
          assessmentId: assessment.id,
          marksObtained,
        },
      });
    }
  }

  for (const directive of params.directives) {
    await prisma.cqiDirective.create({
      data: {
        ...directive,
        sectionId: section.id,
      },
    });
  }
}

async function main() {
  // 1. HOD User
  await prisma.user.upsert({
    where: { email: 'hod.cse@lpu.in' },
    update: { fullName: 'Dr. Rajesh Sharma', role: 'HOD' },
    create: {
      email: 'hod.cse@lpu.in',
      fullName: 'Dr. Rajesh Sharma',
      role: 'HOD',
      department: 'Computer Science & Engineering',
    },
  });

  // 2. Primary Faculty User
  const anuj = await prisma.user.upsert({
    where: { email: 'anujgoyal226@gmail.com' },
    update: { fullName: 'Prof. Anuj', role: 'FACULTY' },
    create: {
      email: 'anujgoyal226@gmail.com',
      fullName: 'Prof. Anuj',
      role: 'FACULTY',
      department: 'Computer Science & Engineering',
    },
  });

  // 3. 9 Additional Indian Faculty Users (Total 10 faculty members)
  const additionalFaculty = [
    { email: 'neha.verma@lpu.in', fullName: 'Prof. Neha Verma' },
    { email: 'vikram.singh@lpu.in', fullName: 'Dr. Vikram Singh' },
    { email: 'priya.nair@lpu.in', fullName: 'Prof. Priya Nair' },
    { email: 'amitabh.kulkarni@lpu.in', fullName: 'Prof. Amitabh Kulkarni' },
    { email: 'sneha.iyer@lpu.in', fullName: 'Prof. Sneha Iyer' },
    { email: 'suresh.menon@lpu.in', fullName: 'Dr. Suresh Menon' },
    { email: 'kavita.joshi@lpu.in', fullName: 'Prof. Kavita Joshi' },
    { email: 'rohit.malhotra@lpu.in', fullName: 'Prof. Rohit Malhotra' },
    { email: 'pooja.deshmukh@lpu.in', fullName: 'Prof. Pooja Deshmukh' },
  ];

  const facultyRecords = [];
  for (const fac of additionalFaculty) {
    const rec = await prisma.user.upsert({
      where: { email: fac.email },
      update: { fullName: fac.fullName, role: 'FACULTY' },
      create: {
        email: fac.email,
        fullName: fac.fullName,
        role: 'FACULTY',
        department: 'Computer Science & Engineering',
      },
    });
    facultyRecords.push(rec);
  }

  const neha = facultyRecords[0];

  // 4. Courses & Sections
  // CS301 • Sec A (Prof. Anuj)
  await seedSectionData({
    courseCode: 'CS301',
    courseTitle: 'Data Structures & Algorithms',
    targetThreshold: 60.0,
    coPoAssignedToId: anuj.id,
    coPoApprovalStatus: 'SUBMITTED',
    coPoRemarks: 'CO-PO articulation matrix submitted for HOD review.',
    sectionName: 'Sec A',
    approvalStatus: 'APPROVED',
    facultyId: anuj.id,
    rollPrefix: '22CSE',
    studentNames: [
      'Aarav Sharma',
      'Ananya Verma',
      'Rohan Gupta',
      'Diya Patel',
      'Kabir Mehta',
      'Ishita Singh',
      'Aditya Yadav',
      'Meera Nair',
      'Arjun Reddy',
      'Kavya Joshi',
    ],
    baseScores: [92, 86, 78, 74, 68, 54, 83, 91, 57, 79],
    directives: [
      {
        title: 'Remedial Graph & Tree Traversal Workshop',
        description: 'Conduct targeted practice session for students scoring below 60% in CO3.',
        targetCo: 'CO3',
        status: 'IN_PROGRESS',
        dueDate: '2026-04-18',
        baselineScore: 56.5,
      },
      {
        title: 'Dynamic Programming Case Study Review',
        description: 'Add 2 memoization & tabulation benchmark problems to CA-3 rubric.',
        targetCo: 'CO4',
        status: 'PENDING',
        dueDate: '2026-04-25',
        baselineScore: 61.2,
      },
    ],
  });

  // CS301 • Sec B (Prof. Neha Verma)
  await seedSectionData({
    courseCode: 'CS301',
    courseTitle: 'Data Structures & Algorithms',
    targetThreshold: 60.0,
    coPoAssignedToId: anuj.id,
    coPoApprovalStatus: 'SUBMITTED',
    coPoRemarks: 'CO-PO articulation matrix submitted for HOD review.',
    sectionName: 'Sec B',
    approvalStatus: 'DRAFT',
    facultyId: neha.id,
    rollPrefix: '22CSE2',
    studentNames: [
      'Vivaan Malhotra',
      'Sanya Kapoor',
      'Karanveer Gill',
      'Niharika Rao',
      'Pranav Kulkarni',
      'Tanishka Bansal',
      'Devansh Tiwari',
      'Riya Chatterjee',
    ],
    baseScores: [85, 90, 72, 64, 55, 79, 82, 69],
    directives: [],
  });

  // CS302 • Sec A (Prof. Anuj)
  await seedSectionData({
    courseCode: 'CS302',
    courseTitle: 'Database Management Systems',
    targetThreshold: 60.0,
    sectionName: 'Sec A',
    approvalStatus: 'APPROVED',
    facultyId: anuj.id,
    rollPrefix: '22CSE1',
    studentNames: [
      'Siddharth Rao',
      'Meera Krishnan',
      'Aditya Joshi',
      'Kavya Menon',
      'Rahul Bhatia',
      'Tanvi Saxena',
      'Nikhil Kapoor',
      'Pooja Reddy',
    ],
    baseScores: [88, 93, 76, 65, 52, 81, 72, 84],
    directives: [],
  });

  console.log('Seeded Indian faculty (HOD + 10 Faculty), courses, sections, students, CO-PO mappings, marks, and CQI directives.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
