import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const [courses, sections, facultyUsers] = await Promise.all([
      prisma.course.findMany({
        include: {
          coPoAssignedTo: {
            select: { id: true, fullName: true, email: true },
          },
        },
        orderBy: { code: 'asc' },
      }),
      prisma.section.findMany({
        include: {
          course: { select: { id: true, code: true, title: true } },
          faculty: { select: { id: true, fullName: true, email: true } },
          students: {
            select: { id: true, rollNumber: true, fullName: true },
            orderBy: { rollNumber: 'asc' },
          },
        },
        orderBy: [{ course: { code: 'asc' } }, { name: 'asc' }],
      }),
      prisma.user.findMany({
        where: { role: 'FACULTY' },
        select: { id: true, fullName: true, email: true, department: true },
        orderBy: { fullName: 'asc' },
      }),
    ]);

    const workloadMap = new Map<string, { assignedSectionsCount: number; totalStudentsCount: number }>();
    for (const f of facultyUsers) {
      workloadMap.set(f.id, { assignedSectionsCount: 0, totalStudentsCount: 0 });
    }

    const formattedSections = sections.map((sec) => {
      const entry = workloadMap.get(sec.facultyId);
      if (entry) {
        entry.assignedSectionsCount += 1;
        entry.totalStudentsCount += sec.students.length;
      }

      return {
        id: sec.id,
        courseId: sec.courseId,
        courseCode: sec.course.code,
        courseTitle: sec.course.title,
        name: sec.name,
        academicTerm: sec.academicTerm,
        facultyId: sec.facultyId,
        facultyName: sec.faculty.fullName,
        facultyEmail: sec.faculty.email,
        approvalStatus: sec.approvalStatus,
        students: sec.students,
        studentCount: sec.students.length,
      };
    });

    const formattedFaculty = facultyUsers.map((f) => {
      const stats = workloadMap.get(f.id) ?? {
        assignedSectionsCount: 0,
        totalStudentsCount: 0,
      };
      return {
        ...f,
        assignedSectionsCount: stats.assignedSectionsCount,
        totalStudentsCount: stats.totalStudentsCount,
      };
    });

    return NextResponse.json({
      courses,
      sections: formattedSections,
      faculty: formattedFaculty,
    });
  } catch (error) {
    console.error('Error in GET /api/hod/allotments:', error);
    return NextResponse.json(
      { error: 'Failed to load HOD allotments.' },
      { status: 500 }
    );
  }
}
