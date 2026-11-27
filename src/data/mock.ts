export type Subject = {
  id: string
  name: string
  code: string
  accent: string
  icon: string
  progress: number
  lessons: number
  completed: number
}

export const mockSubjects: Subject[] = [
  { id: 'math', name: 'Mathematics', code: 'MATH', accent: '#6c5ce7', icon: '∑', progress: 68, lessons: 24, completed: 16 },
  { id: 'physics', name: 'Physics', code: 'PHY', accent: '#f59e0b', icon: 'ψ', progress: 52, lessons: 18, completed: 9 },
  { id: 'chemistry', name: 'Chemistry', code: 'CHEM', accent: '#22b99a', icon: '⚗', progress: 41, lessons: 20, completed: 8 },
  { id: 'biology', name: 'Biology', code: 'BIO', accent: '#ec5b86', icon: '⌁', progress: 76, lessons: 22, completed: 17 },
]

export const mockLessons = [
  { id: '1', subjectId: 'math', title: 'Quadratic Equations', subject: 'Mathematics', progress: 72, duration: '18 min', state: 'Continue', summary: 'Explore standard form, roots, and ways to solve quadratic equations.', sections: ['Standard form', 'Factoring', 'The quadratic formula'] },
  { id: '2', subjectId: 'physics', title: 'Newton’s Laws of Motion', subject: 'Physics', progress: 45, duration: '24 min', state: 'Continue', summary: 'Understand how forces affect the motion of objects.', sections: ['Inertia', 'Force and acceleration', 'Action and reaction'] },
  { id: '3', subjectId: 'chemistry', title: 'Chemical Bonding', subject: 'Chemistry', progress: 100, duration: '21 min', state: 'Review', summary: 'Review how atoms form bonds to reach more stable arrangements.', sections: ['Ionic bonds', 'Covalent bonds', 'Bond properties'] },
  { id: '4', subjectId: 'biology', title: 'Cell Structure', subject: 'Biology', progress: 35, duration: '16 min', state: 'Continue', summary: 'Explore the structures that make up plant and animal cells.', sections: ['Cell membrane', 'Cytoplasm', 'Organelles'] },
]

export const mockExams = [
  { id: '1', title: 'Mathematics Mid-term Mock', questions: 40, duration: 90, date: 'Nov 28' },
  { id: '2', title: 'Science Combined Practice', questions: 50, duration: 120, date: 'Dec 02' },
]

export const mockPracticeSets = [
  { id: 'math', title: 'Mathematics Practice', detail: '25 questions', progress: 68, accent: '#6857d9' },
  { id: 'physics', title: 'Physics Challenge', detail: '20 questions', progress: 42, accent: '#e79a2a' },
  { id: 'chemistry', title: 'Chemistry Essentials', detail: '30 questions', progress: 55, accent: '#22b99a' },
]
