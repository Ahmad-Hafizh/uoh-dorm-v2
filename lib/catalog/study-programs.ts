export interface UohCollegeOption {
  nameEn: string;
  nameAr: string;
}

export interface UohStudyProgramOption {
  code: string;
  nameEn: string;
  nameAr: string;
  collegeEn: string;
  collegeAr: string;
}

/**
 * Normalizes Arabic and Latin text for forgiving bilingual search
 * (normalizes alif/hamzah forms, taa marbuta, alif maqsura, and strips diacritics).
 */
export function normalizeBilingualSearch(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u064B-\u065F\u0670]/g, "") // Arabic diacritics
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[\u0300-\u036f]/g, ""); // Latin diacritics
}

/**
 * Official University of Ha'il (UoH) colleges & institutes.
 * Single source of truth shared between /students and /documents.
 */
export const UOH_COLLEGES: readonly UohCollegeOption[] = [
  { nameEn: "College of Sharia and Law", nameAr: "كلية الشريعة والقانون" },
  { nameEn: "College of Arts", nameAr: "كلية الآداب" },
  { nameEn: "College of Education", nameAr: "كلية التربية" },
  { nameEn: "College of Business Administration", nameAr: "كلية إدارة الأعمال" },
  {
    nameEn: "College of Computer Science and Engineering",
    nameAr: "كلية علوم وهندسة الحاسب الآلي",
  },
  { nameEn: "College of Engineering", nameAr: "كلية الهندسة" },
  { nameEn: "College of Medicine", nameAr: "كلية الطب" },
  { nameEn: "College of Dentistry", nameAr: "كلية طب الأسنان" },
  { nameEn: "College of Pharmacy", nameAr: "كلية الصيدلة" },
  { nameEn: "College of Nursing", nameAr: "كلية التمريض" },
  { nameEn: "College of Applied Medical Sciences", nameAr: "كلية العلوم الطبية التطبيقية" },
  {
    nameEn: "College of Public Health and Health Informatics",
    nameAr: "كلية الصحة العامة والمعلوماتية الصحية",
  },
  { nameEn: "College of Sciences", nameAr: "كلية العلوم" },
  { nameEn: "Applied College", nameAr: "الكلية التطبيقية" },
  { nameEn: "Deanship of Preparatory Year", nameAr: "عمادة السنة التحضيرية" },
  {
    nameEn: "Arabic Language Institute for Non-Native Speakers",
    nameAr: "معهد اللغة العربية لغير الناطقين بها",
  },
] as const;

/**
 * Centralized catalog of official University of Ha'il (UoH) Study Programs / Majors (EN + AR).
 * Shared across /students (Add Study Program presets) and /documents (Stipend & Major Transfer).
 */
export const UOH_STUDY_PROGRAMS: readonly UohStudyProgramOption[] = [
  // Sharia, Law, Arts & Education
  {
    code: "SHARIA",
    nameEn: "Sharia",
    nameAr: "الشريعة",
    collegeEn: "College of Sharia and Law",
    collegeAr: "كلية الشريعة والقانون",
  },
  {
    code: "LAW",
    nameEn: "Law",
    nameAr: "القانون",
    collegeEn: "College of Sharia and Law",
    collegeAr: "كلية الشريعة والقانون",
  },
  {
    code: "ISLAMIC_STUDIES",
    nameEn: "Islamic Studies",
    nameAr: "الدراسات الإسلامية",
    collegeEn: "College of Arts",
    collegeAr: "كلية الآداب",
  },
  {
    code: "ARABIC_LANGUAGE",
    nameEn: "Arabic Language",
    nameAr: "اللغة العربية",
    collegeEn: "College of Arts",
    collegeAr: "كلية الآداب",
  },
  {
    code: "ENGLISH_LANGUAGE",
    nameEn: "English Language",
    nameAr: "اللغة الإنجليزية",
    collegeEn: "College of Arts",
    collegeAr: "كلية الآداب",
  },
  {
    code: "HISTORY",
    nameEn: "History",
    nameAr: "التاريخ",
    collegeEn: "College of Arts",
    collegeAr: "كلية الآداب",
  },
  {
    code: "GEOGRAPHY",
    nameEn: "Geography",
    nameAr: "الجغرافيا",
    collegeEn: "College of Arts",
    collegeAr: "كلية الآداب",
  },
  {
    code: "PSYCHOLOGY",
    nameEn: "Psychology",
    nameAr: "علم النفس",
    collegeEn: "College of Education",
    collegeAr: "كلية التربية",
  },
  {
    code: "SOCIAL_SCIENCES",
    nameEn: "Social Sciences",
    nameAr: "العلوم الاجتماعية",
    collegeEn: "College of Arts",
    collegeAr: "كلية الآداب",
  },
  {
    code: "SPECIAL_EDUCATION",
    nameEn: "Special Education",
    nameAr: "التربية الخاصة",
    collegeEn: "College of Education",
    collegeAr: "كلية التربية",
  },

  // Business Administration
  {
    code: "ACCOUNTING",
    nameEn: "Accounting",
    nameAr: "المحاسبة",
    collegeEn: "College of Business Administration",
    collegeAr: "كلية إدارة الأعمال",
  },
  {
    code: "MARKETING",
    nameEn: "Marketing",
    nameAr: "التسويق",
    collegeEn: "College of Business Administration",
    collegeAr: "كلية إدارة الأعمال",
  },
  {
    code: "MANAGEMENT",
    nameEn: "Management",
    nameAr: "الإدارة",
    collegeEn: "College of Business Administration",
    collegeAr: "كلية إدارة الأعمال",
  },
  {
    code: "MIS",
    nameEn: "Management Information Systems",
    nameAr: "نظم المعلومات الإدارية",
    collegeEn: "College of Business Administration",
    collegeAr: "كلية إدارة الأعمال",
  },
  {
    code: "ECONOMICS_FINANCE",
    nameEn: "Economics & Finance",
    nameAr: "الاقتصاد والمالية",
    collegeEn: "College of Business Administration",
    collegeAr: "كلية إدارة الأعمال",
  },

  // Computer Science & Engineering
  {
    code: "COMPUTER_SCIENCE",
    nameEn: "Computer Science",
    nameAr: "علوم الحاسب",
    collegeEn: "College of Computer Science and Engineering",
    collegeAr: "كلية علوم وهندسة الحاسب الآلي",
  },
  {
    code: "SOFTWARE_ENGINEERING",
    nameEn: "Software Engineering",
    nameAr: "هندسة البرمجيات",
    collegeEn: "College of Computer Science and Engineering",
    collegeAr: "كلية علوم وهندسة الحاسب الآلي",
  },
  {
    code: "COMPUTER_ENGINEERING",
    nameEn: "Computer Engineering",
    nameAr: "هندسة الحاسب",
    collegeEn: "College of Computer Science and Engineering",
    collegeAr: "كلية علوم وهندسة الحاسب الآلي",
  },
  {
    code: "INFORMATION_COMPUTER_SCIENCE",
    nameEn: "Information & Computer Science",
    nameAr: "المعلومات وعلوم الحاسب",
    collegeEn: "College of Computer Science and Engineering",
    collegeAr: "كلية علوم وهندسة الحاسب الآلي",
  },
  {
    code: "CYBERSECURITY",
    nameEn: "Cybersecurity",
    nameAr: "الأمن السيبراني",
    collegeEn: "College of Computer Science and Engineering",
    collegeAr: "كلية علوم وهندسة الحاسب الآلي",
  },

  // Engineering
  {
    code: "CIVIL_ENGINEERING",
    nameEn: "Civil Engineering",
    nameAr: "الهندسة المدنية",
    collegeEn: "College of Engineering",
    collegeAr: "كلية الهندسة",
  },
  {
    code: "ELECTRICAL_ENGINEERING",
    nameEn: "Electrical Engineering",
    nameAr: "الهندسة الكهربائية",
    collegeEn: "College of Engineering",
    collegeAr: "كلية الهندسة",
  },
  {
    code: "MECHANICAL_ENGINEERING",
    nameEn: "Mechanical Engineering",
    nameAr: "الهندسة الميكانيكية",
    collegeEn: "College of Engineering",
    collegeAr: "كلية الهندسة",
  },
  {
    code: "CHEMICAL_ENGINEERING",
    nameEn: "Chemical Engineering",
    nameAr: "الهندسة الكيميائية",
    collegeEn: "College of Engineering",
    collegeAr: "كلية الهندسة",
  },
  {
    code: "INDUSTRIAL_ENGINEERING",
    nameEn: "Industrial Engineering",
    nameAr: "الهندسة الصناعية",
    collegeEn: "College of Engineering",
    collegeAr: "كلية الهندسة",
  },
  {
    code: "ARCHITECTURAL_ENGINEERING",
    nameEn: "Architectural Engineering",
    nameAr: "الهندسة المعمارية",
    collegeEn: "College of Engineering",
    collegeAr: "كلية الهندسة",
  },

  // Health & Medical Sciences
  {
    code: "MEDICINE",
    nameEn: "Medicine",
    nameAr: "الطب البشري",
    collegeEn: "College of Medicine",
    collegeAr: "كلية الطب",
  },
  {
    code: "DENTISTRY",
    nameEn: "Dentistry",
    nameAr: "طب الأسنان",
    collegeEn: "College of Dentistry",
    collegeAr: "كلية طب الأسنان",
  },
  {
    code: "PHARMACY",
    nameEn: "Pharmacy",
    nameAr: "الصيدلة",
    collegeEn: "College of Pharmacy",
    collegeAr: "كلية الصيدلة",
  },
  {
    code: "NURSING",
    nameEn: "Nursing",
    nameAr: "التمريض",
    collegeEn: "College of Nursing",
    collegeAr: "كلية التمريض",
  },
  {
    code: "CLINICAL_NUTRITION",
    nameEn: "Clinical Nutrition",
    nameAr: "التغذية السريرية",
    collegeEn: "College of Applied Medical Sciences",
    collegeAr: "كلية العلوم الطبية التطبيقية",
  },
  {
    code: "MEDICAL_LABORATORY_SCIENCES",
    nameEn: "Medical Laboratory Sciences",
    nameAr: "المختبرات السريرية",
    collegeEn: "College of Applied Medical Sciences",
    collegeAr: "كلية العلوم الطبية التطبيقية",
  },
  {
    code: "PHYSICAL_THERAPY",
    nameEn: "Physical Therapy",
    nameAr: "العلاج الطبيعي",
    collegeEn: "College of Applied Medical Sciences",
    collegeAr: "كلية العلوم الطبية التطبيقية",
  },
  {
    code: "DIAGNOSTIC_RADIOLOGY",
    nameEn: "Diagnostic Radiology",
    nameAr: "الأشعة التشخيصية",
    collegeEn: "College of Applied Medical Sciences",
    collegeAr: "كلية العلوم الطبية التطبيقية",
  },
  {
    code: "PUBLIC_HEALTH",
    nameEn: "Public Health",
    nameAr: "الصحة العامة",
    collegeEn: "College of Public Health and Health Informatics",
    collegeAr: "كلية الصحة العامة والمعلوماتية الصحية",
  },

  // Natural Sciences
  {
    code: "BIOLOGY",
    nameEn: "Biology",
    nameAr: "الأحياء",
    collegeEn: "College of Sciences",
    collegeAr: "كلية العلوم",
  },
  {
    code: "CHEMISTRY",
    nameEn: "Chemistry",
    nameAr: "الكيمياء",
    collegeEn: "College of Sciences",
    collegeAr: "كلية العلوم",
  },
  {
    code: "PHYSICS",
    nameEn: "Physics",
    nameAr: "الفيزياء",
    collegeEn: "College of Sciences",
    collegeAr: "كلية العلوم",
  },
  {
    code: "MATHEMATICS",
    nameEn: "Mathematics",
    nameAr: "الرياضيات",
    collegeEn: "College of Sciences",
    collegeAr: "كلية العلوم",
  },

  // Preparatory Tracks & Arabic Language Institute
  {
    code: "CFY_HEALTH",
    nameEn: "Common First Year — Health Track",
    nameAr: "السنة الأولى المشتركة - المسار الصحي",
    collegeEn: "Deanship of Preparatory Year",
    collegeAr: "عمادة السنة التحضيرية",
  },
  {
    code: "CFY_ENGINEERING_SCIENCE",
    nameEn: "Common First Year — Engineering & Science Track",
    nameAr: "السنة الأولى المشتركة - المسار الهندسي والعلمي",
    collegeEn: "Deanship of Preparatory Year",
    collegeAr: "عمادة السنة التحضيرية",
  },
  {
    code: "CFY_HUMANITIES",
    nameEn: "Common First Year — Humanities Track",
    nameAr: "السنة الأولى المشتركة - المسار الإنساني",
    collegeEn: "Deanship of Preparatory Year",
    collegeAr: "عمادة السنة التحضيرية",
  },
  {
    code: "ARABIC_INSTITUTE",
    nameEn: "Arabic Language Institute for Non-Native Speakers",
    nameAr: "معهد اللغة العربية لغير الناطقين بها",
    collegeEn: "Arabic Language Institute for Non-Native Speakers",
    collegeAr: "معهد اللغة العربية لغير الناطقين بها",
  },
] as const;

export function findUohStudyProgramByName(
  name?: string | null,
): UohStudyProgramOption | undefined {
  if (!name?.trim()) return undefined;
  const target = normalizeBilingualSearch(name);
  return UOH_STUDY_PROGRAMS.find(
    (p) =>
      normalizeBilingualSearch(p.nameEn) === target ||
      normalizeBilingualSearch(p.nameAr) === target,
  );
}
