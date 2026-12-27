// Every course and its sections, in course order. A test on several sections sits after the last
// one it covers, and has no number. An entry with materials names its folder
// under public/<course slug>/, which holds one HTML file per material.
// tests/resources.test.ts checks this list against public/.

type Material = "guide" | "quiz" | "test";

type Section = {
  number?: number;
  title: string;
  folder?: string;
  materials: readonly Material[];
};

type Course = {
  slug: string;
  title: string;
  about: string;
  sections: readonly Section[];
};

export const courses: readonly Course[] = [
  {
    slug: "aws-cloud-practitioner",
    title: "AWS Certified Cloud Practitioner",
    about:
      "Notes for Stephane Maarek's Udemy course. Lecture and slide numbers refer to that course.",
    sections: [
      {
        number: 1,
        title: "Course introduction and an AWS account",
        materials: [],
      },
      { number: 2, title: "Getting the course files", materials: [] },
      {
        number: 3,
        title: "Cloud computing basics",
        folder: "03-what-is-cloud-computing",
        materials: ["guide", "quiz"],
      },
      {
        number: 4,
        title: "Users, permissions and sign-in (IAM)",
        folder: "04-iam",
        materials: ["guide", "quiz"],
      },
      {
        number: 5,
        title: "Virtual servers (EC2)",
        folder: "05-ec2",
        materials: ["guide", "quiz"],
      },
      {
        title: "Test 1: sections 3 to 5",
        folder: "test-1-foundations",
        materials: ["test"],
      },
    ],
  },
];

export const materialLabels: Record<Material, string> = {
  guide: "Guide",
  quiz: "Quiz",
  test: "Test",
};

export function materialPath(
  course: Course,
  section: Section,
  material: Material,
): string {
  return `/${course.slug}/${section.folder}/${material}.html`;
}
