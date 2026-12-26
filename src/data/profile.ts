/** The name, the description and the links that all pages share. */
export const profile = {
  name: 'Javier Ferrer Sánchez-Barcaiztegui',
  shortName: 'Javier Ferrer',
  place: 'Madrid, Spain',
  description:
    'Software engineer in Madrid. I like building software people actually use and learning from great teams.',
  links: [
    {
      label: 'GitHub',
      href: 'https://github.com/javierferrersb',
      icon: 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z',
    },
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/javierfsb',
      icon: 'M0 1.146C0 .513.526 0 1.175 0h13.65C15.474 0 16 .513 16 1.146v13.708c0 .633-.526 1.146-1.175 1.146H1.175C.526 16 0 15.487 0 14.854V1.146Zm4.943 12.248V6.169H2.542v7.225h2.401Zm-1.2-8.212c.837 0 1.358-.554 1.358-1.248-.015-.709-.52-1.248-1.342-1.248-.822 0-1.359.54-1.359 1.248 0 .694.521 1.248 1.327 1.248h.016Zm4.908 8.212V9.359c0-.216.016-.432.08-.586.173-.431.568-.878 1.232-.878.869 0 1.216.662 1.216 1.634v3.865h2.401V9.25c0-2.22-1.184-3.252-2.764-3.252-1.274 0-1.845.7-2.165 1.193v.025h-.016a5.54 5.54 0 0 1 .016-.025V6.169h-2.4c.03.678 0 7.225 0 7.225h2.4Z',
    },
  ],
};

interface Position {
  title: string;
  /** With the year on both sides. */
  dates: string;
  /** What the work was, without "I". */
  text?: string;
}
/** The timeline on the home page. The newest comes first, also in one company. */
export const work: { place: string; positions: Position[] }[] = [
  {
    place: 'Fever',
    positions: [
      { title: 'Software Engineer', dates: 'Sep 2026 – Present' },
      { title: 'Software Engineer, Graduate Program', dates: 'Mar 2026 – Sep 2026' },
    ],
  },
  {
    place: 'VRAIN',
    positions: [
      {
        title: 'Research and Development Technician',
        dates: 'Nov 2023 – Jul 2024',
        text: 'Lead engineer for a patented anonymous access system. Built a working prototype (TRL\u00a06) that proved the feasibility of Distributed Homomorphic Cryptography (ARA2) for secure, anonymous access. Turned the theoretical proposal into scalable microservices with TypeScript, Docker and Kubernetes.',
      },
    ],
  },
  {
    place: 'Izertis',
    positions: [
      {
        title: 'Software Developer',
        dates: 'Jan 2023 – Apr 2023',
        text: 'Expanded the products available in a life insurance web app by 40% in four months. Built the backend on AWS, with DynamoDB, Lambda, API Gateway and S3, and the frontend with Angular. Met with clients regularly to gather requirements and act on their feedback.',
      },
    ],
  },
];
