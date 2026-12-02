export type WorkStep = {
  title: string;
  points: string[];
};

export const workflowHeadline = "From your idea to a finished website.";
export const workSteps: WorkStep[] = [
  { title: "Share your idea", points: ["Tell BlueMind AI about your business and the website you need. The assistant organizes the details and sends your request to our team."] },
  { title: "We review your request", points: ["Our team reviews your idea and the features your website needs. If we need more details, we’ll ask you."] },
  { title: "Choose Your Direction", points: ["We prepare up to four design concepts. You choose the direction you like most."] },
  { title: "We Build & Refine", points: ["Once you choose a direction, we build the website and refine the details with you."] },
  { title: "Review & Approval", points: ["You review the finished website and make sure everything is right before final delivery."] },
  { title: "Payment", points: ["Once everything is approved, we complete the payment before the final handover."] },
  { title: "Final Delivery", points: ["You receive your completed website, along with the files and access included in your project."] },
];
