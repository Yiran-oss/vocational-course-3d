import { hashPassword } from './auth.js'

export function seed() {
  const db = {
    users: [
      { username: 'admin', password: hashPassword('admin123'), role: 'admin', name: '教务管理员' },
      { username: 'teacher', password: hashPassword('teacher123'), role: 'teacher', name: '王建国', teacherId: 't1' },
      { username: 'student', password: hashPassword('student123'), role: 'student', name: '张小明', classId: 'c1' },
    ],
    teachers: [
      { id: 't1', name: '王建国', subjects: ['机电'], maxHours: 16 },
      { id: 't2', name: '李晓梅', subjects: ['计算机'], maxHours: 16 },
      { id: 't3', name: '赵国强', subjects: ['汽车'], maxHours: 14 },
      { id: 't4', name: '陈静', subjects: ['计算机'], maxHours: 12 },
    ],
    classes: [
      { id: 'c1', name: '机电一体化 2301', size: 42, major: '机电' },
      { id: 'c2', name: '计算机应用 2302', size: 38, major: '计算机' },
      { id: 'c3', name: '汽车检测 2301', size: 35, major: '汽车' },
    ],
    courses: [
      { id: 'k1', name: 'PLC 编程实训', subject: '机电', roomType: '实训室', hours: 4, credit: 2, capacity: 42 },
      { id: 'k2', name: 'Web 前端开发', subject: '计算机', roomType: '机房', hours: 4, credit: 2, capacity: 38 },
      { id: 'k3', name: '数据库原理', subject: '计算机', roomType: '机房', hours: 2, credit: 1, capacity: 40 },
      { id: 'k4', name: '发动机拆装', subject: '汽车', roomType: '实训室', hours: 4, credit: 2, capacity: 35 },
      { id: 'k5', name: '电工基础', subject: '机电', roomType: '普通', hours: 2, credit: 1, capacity: 45 },
    ],
    rooms: [
      { id: 'r1', name: '实训楼 A301', capacity: 45, types: ['实训室'] },
      { id: 'r2', name: '实训楼 A302', capacity: 40, types: ['机房'] },
      { id: 'r3', name: '教学楼 B201', capacity: 60, types: ['普通'] },
      { id: 'r4', name: '实训楼 A205', capacity: 30, types: ['实训室'] },
    ],
    schedules: [
      { id: 's1', courseId: 'k1', classId: 'c1', teacherId: 't1', roomId: 'r1', slot: { week: 1, day: 1, period: 1 }, status: 'approved', submittedBy: 'admin' },
      { id: 's2', courseId: 'k2', classId: 'c2', teacherId: 't2', roomId: 'r2', slot: { week: 1, day: 1, period: 1 }, status: 'approved', submittedBy: 'admin' },
      { id: 's3', courseId: 'k3', classId: 'c2', teacherId: 't4', roomId: 'r2', slot: { week: 1, day: 2, period: 3 }, status: 'approved', submittedBy: 'admin' },
      // 下面两条是故意留的问题数据，用于演示预警中心
      { id: 's4', courseId: 'k4', classId: 'c3', teacherId: 't3', roomId: 'r3', slot: { week: 1, day: 3, period: 2 }, status: 'approved', submittedBy: 'admin' },
      { id: 's5', courseId: 'k5', classId: 'c1', teacherId: 't1', roomId: 'r4', slot: { week: 1, day: 4, period: 2 }, status: 'pending', submittedBy: 'teacher' },
    ],
    enrollments: [],
  }
  return db
}
