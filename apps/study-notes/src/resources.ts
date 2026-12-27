// Every course and its sections, in course order. A test on several sections sits after the last
// one it covers, and has no number. An entry's folder is under public/<course slug>/ and holds one
// HTML file per material. A folder with no materials yet is a placeholder: the page is planned.
// An entry with no folder will never have a page.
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
      {
        number: 2,
        title: "Getting the course files",
        materials: [],
      },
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
      {
        number: 6,
        title: "Storage for virtual servers",
        folder: "06-ec2-instance-storage",
        materials: [],
      },
      {
        number: 7,
        title: "Load balancing and automatic scaling",
        folder: "07-elb-and-asg",
        materials: [],
      },
      {
        number: 8,
        title: "File storage (S3)",
        folder: "08-s3",
        materials: [],
      },
      {
        title: "Test 2: sections 3 to 8",
        folder: "test-2-storage-and-scaling",
        materials: [],
      },
      {
        number: 9,
        title: "Databases and analytics",
        folder: "09-databases-and-analytics",
        materials: [],
      },
      {
        number: 10,
        title: "Containers, Lambda and other ways to run code",
        folder: "10-other-compute",
        materials: [],
      },
      {
        number: 11,
        title: "Deploying and managing at scale",
        folder: "11-deployments",
        materials: [],
      },
      {
        number: 12,
        title: "Reaching users around the world",
        folder: "12-global-infrastructure",
        materials: [],
      },
      {
        title: "Test 3: sections 3 to 12",
        folder: "test-3-building-and-running-apps",
        materials: [],
      },
      {
        number: 13,
        title: "Connecting applications",
        folder: "13-cloud-integrations",
        materials: [],
      },
      {
        number: 14,
        title: "Monitoring",
        folder: "14-cloud-monitoring",
        materials: [],
      },
      {
        number: 15,
        title: "Networking (VPC)",
        folder: "15-vpc-and-networking",
        materials: [],
      },
      {
        number: 16,
        title: "Security and compliance",
        folder: "16-security-and-compliance",
        materials: [],
      },
      {
        title: "Test 4: sections 3 to 16",
        folder: "test-4-connecting-and-protecting",
        materials: [],
      },
      {
        number: 17,
        title: "AI and machine learning services",
        folder: "17-machine-learning",
        materials: [],
      },
      {
        number: 18,
        title: "Accounts, billing and support",
        folder: "18-billing-and-support",
        materials: [],
      },
      {
        number: 19,
        title: "More ways to sign in",
        folder: "19-advanced-identity",
        materials: [],
      },
      {
        number: 20,
        title: "Other services",
        folder: "20-other-services",
        materials: [],
      },
      {
        number: 21,
        title: "Good architecture and getting help",
        folder: "21-architecting-and-ecosystem",
        materials: [],
      },
      {
        title: "Test 5: sections 3 to 21",
        folder: "test-5-money-and-the-rest",
        materials: [],
      },
      {
        number: 22,
        title: "Getting ready for the exam",
        materials: [],
      },
      {
        title: "Practice exam: everything",
        folder: "practice-exam",
        materials: [],
      },
      {
        number: 23,
        title: "Wrapping up",
        materials: [],
      },
    ],
  },
  {
    slug: "aws-ai-practitioner",
    title: "AWS Certified AI Practitioner",
    about:
      "Notes for Stephane Maarek's Udemy course. Lecture and slide numbers refer to that course.",
    sections: [
      {
        number: 1,
        title: "What is AI?",
        folder: "01-introduction",
        materials: ["guide", "quiz"],
      },
      {
        number: 2,
        title: "Getting the course files",
        materials: [],
      },
      {
        number: 3,
        title: "Cloud computing basics",
        folder: "03-cloud-computing",
        materials: [],
      },
      {
        number: 4,
        title: "Course costs and a budget",
        materials: [],
      },
      {
        number: 5,
        title: "Generative AI and Amazon Bedrock",
        folder: "05-bedrock-and-genai",
        materials: [],
      },
      {
        number: 6,
        title: "Writing good prompts",
        folder: "06-prompt-engineering",
        materials: [],
      },
      {
        title: "Test 1: sections 1 to 6",
        folder: "test-1-generative-ai",
        materials: [],
      },
      {
        number: 7,
        title: "Amazon Q and Amazon Quick",
        folder: "07-amazon-q",
        materials: [],
      },
      {
        number: 8,
        title: "How AI and machine learning work",
        folder: "08-ai-and-ml",
        materials: [],
      },
      {
        number: 9,
        title: "Ready-made AI services",
        folder: "09-managed-ai-services",
        materials: [],
      },
      {
        title: "Test 2: sections 1 to 9",
        folder: "test-2-machine-learning-and-services",
        materials: [],
      },
      {
        number: 10,
        title: "Building models with SageMaker",
        folder: "10-sagemaker",
        materials: [],
      },
      {
        number: 11,
        title: "Responsible AI, security and governance",
        folder: "11-ai-challenges-and-responsibilities",
        materials: [],
      },
      {
        number: 12,
        title: "AWS security services",
        folder: "12-security-services",
        materials: [],
      },
      {
        title: "Test 3: sections 1 to 12",
        folder: "test-3-responsible-and-secure-ai",
        materials: [],
      },
      {
        number: 13,
        title: "Getting ready for the exam",
        materials: [],
      },
      {
        title: "Practice exam: everything",
        folder: "practice-exam",
        materials: [],
      },
      {
        number: 14,
        title: "Wrapping up",
        materials: [],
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
