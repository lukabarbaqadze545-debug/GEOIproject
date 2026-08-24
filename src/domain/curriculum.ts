/**
 * The starting curriculum.
 *
 * This is a seed, not a fixed syllabus: topics are ordinary records the user
 * can rename, restatus, reorder or extend. Order within a category is the
 * order they are worth learning in.
 *
 * Topic *names* are display text and are therefore Georgian. They are also what
 * `domain/lessons` matches a lesson against, so every lesson keeps its English
 * name as an alias — a database seeded before this translation still resolves.
 */

export interface SeedTopic {
  name: string;
  category: string;
  notes: string;
}

export const CPP_CATEGORY = 'C++';
export const FOUNDATIONS_CATEGORY = 'ალგორითმული საფუძვლები';

export const SEED_TOPICS: SeedTopic[] = [
  {
    name: 'ძირითადი სინტაქსი',
    category: CPP_CATEGORY,
    notes: 'პროგრამის აგებულება, main(), ჰედერები, ინსტრუქციები, კომენტარები, კომპილაცია.',
  },
  {
    name: 'შეყვანა / გამოტანა',
    category: CPP_CATEGORY,
    notes: 'cin/cout, კითხვა ბოლომდე (EOF), სწრაფი I/O (sync_with_stdio, tie), ფორმატირებული გამოტანა.',
  },
  {
    name: 'ცვლადები და მონაცემთა ტიპები',
    category: CPP_CATEGORY,
    notes: 'int vs long long, გადავსების ზღვრები, char, bool, double-ის სიზუსტე, ტიპის გადაყვანა.',
  },
  {
    name: 'პირობითი ოპერატორები',
    category: CPP_CATEGORY,
    notes: 'if/else, შედარებისა და ლოგიკური ოპერატორები, ternary, switch.',
  },
  {
    name: 'ციკლები',
    category: CPP_CATEGORY,
    notes: 'for, while, do-while, break/continue, ჩადგმული ციკლები, ციკლის ინვარიანტი.',
  },
  {
    name: 'ფუნქციები',
    category: CPP_CATEGORY,
    notes: 'პარამეტრები, დაბრუნებული მნიშვნელობა, გადაცემა მნიშვნელობით და მისამართით, ხილვადობა, რეკურსიის საწყისები.',
  },
  {
    name: 'მასივები',
    category: CPP_CATEGORY,
    notes: 'ფიქსირებული მასივები, ორგანზომილებიანი მასივები, საზღვრები, გლობალური vs ლოკალური, ინიციალიზაცია.',
  },
  {
    name: 'ვექტორი',
    category: CPP_CATEGORY,
    notes: 'push_back, size, resize, გადარჩევა, ორგანზომილებიანი ვექტორები, გადაცემა მისამართით.',
  },
  {
    name: 'სტრიქონები',
    category: CPP_CATEGORY,
    notes: 'std::string-ის მოქმედებები, substr, find, შედარება, სიმბოლოებზე არითმეტიკა.',
  },
  {
    name: 'წყვილი (pair)',
    category: CPP_CATEGORY,
    notes: 'make_pair, first/second, წყვილები ვექტორში, დალაგება მეორე ელემენტით.',
  },
  {
    name: 'STL-ის საფუძვლები',
    category: CPP_CATEGORY,
    notes: 'sort, reverse, min/max, accumulate, set, map, იტერატორები, lower_bound.',
  },
  {
    name: 'დროითი სირთულე',
    category: FOUNDATIONS_CATEGORY,
    notes: 'Big-O, მოქმედებების დათვლა, ~10^8 მოქმედება წამში, მიდგომის შერჩევა შეზღუდვების მიხედვით.',
  },
  {
    name: 'დალაგება',
    category: FOUNDATIONS_CATEGORY,
    notes: 'std::sort, საკუთარი კომპარატორი, stable_sort, დალაგება როგორც მოსამზადებელი ნაბიჯი.',
  },
  {
    name: 'სიმულაცია',
    category: FOUNDATIONS_CATEGORY,
    notes: 'პირობის ზუსტად და ყურადღებით განხორციელება; ბადეზე და ნაბიჯ-ნაბიჯ ამოცანები.',
  },
  {
    name: 'სრული გადარჩევა (Brute Force)',
    category: FOUNDATIONS_CATEGORY,
    notes: 'ყველა ვარიანტის გადარჩევა, ჩადგმული ციკლები, ქვესიმრავლეები, გადანაცვლებები, გასხვლა.',
  },
];

/* ------------------------------------------------------------------ */
/* Week 1 training plan                                                */
/* ------------------------------------------------------------------ */

export interface SeedDay {
  /** Offset from the start of the training week (0 = day one). */
  offset: number;
  title: string;
  goal: string;
  /** Topic names, matched against the seeded curriculum. */
  topics: string[];
  targetStudyMinutes: number;
  targetProblems: number;
  tasks: { text: string; estimatedMinutes: number; topic?: string }[];
  notes?: string;
}

/**
 * Seven days covering the Week 1 syllabus. Targets add up to 24 problems,
 * inside the 15–25 goal, with the timed contest on day six and the weekly
 * report written on day seven. Nothing is pre-completed — these are goals.
 *
 * `topics` and `task.topic` are matched by name against `SEED_TOPICS`, so they
 * must stay spelled exactly as the topics above.
 */
export const WEEK_ONE_PLAN: SeedDay[] = [
  {
    offset: 0,
    title: 'დღე 1 — C++-ის საფუძვლები',
    goal: 'ისწავლე C++ კოდის დაწერა, კომპილაცია და გაშვება. წაიკითხე შეყვანა და დაბეჭდე პასუხი უპრობლემოდ.',
    topics: ['ძირითადი სინტაქსი', 'შეყვანა / გამოტანა', 'ცვლადები და მონაცემთა ტიპები'],
    targetStudyMinutes: 90,
    targetProblems: 3,
    tasks: [
      { text: 'C++-ის ძირითადი სინტაქსი — პროგრამის აგებულება და კომპილაცია', estimatedMinutes: 30, topic: 'ძირითადი სინტაქსი' },
      { text: 'შეყვანა/გამოტანა — cin, cout, n რიცხვის წაკითხვა, კითხვა ბოლომდე', estimatedMinutes: 30, topic: 'შეყვანა / გამოტანა' },
      { text: 'ცვლადები და ტიპები — int vs long long, გადავსების ზღვრები', estimatedMinutes: 30, topic: 'ცვლადები და მონაცემთა ტიპები' },
      { text: 'ამოხსენი 3 შესავალი ამოცანა', estimatedMinutes: 45 },
      { text: 'დაწერე დღის ჩანაწერები', estimatedMinutes: 10 },
    ],
    notes: 'ჩაიწერე int-ისა და long long-ის ზუსტი ზღვრები. მთელი წელი დაგჭირდება.',
  },
  {
    offset: 1,
    title: 'დღე 2 — პირობები და ციკლები',
    goal: 'ისწავლე პირობის თარგმნა სწორ კოდში პირველივე მცდელობით.',
    topics: ['პირობითი ოპერატორები', 'ციკლები'],
    targetStudyMinutes: 120,
    targetProblems: 4,
    tasks: [
      { text: 'პირობები — if/else ჯაჭვი, ლოგიკური ოპერატორები, ternary', estimatedMinutes: 45, topic: 'პირობითი ოპერატორები' },
      { text: 'ციკლები — for, while, ჩადგმული ციკლები, break/continue', estimatedMinutes: 60, topic: 'ციკლები' },
      { text: 'ამოხსენი 4 ამოცანა ციკლებითა და პირობებით', estimatedMinutes: 60 },
      { text: 'გადახედე გუშინდელ შეცდომებს', estimatedMinutes: 15 },
      { text: 'დაწერე დღის ჩანაწერები', estimatedMinutes: 10 },
    ],
  },
  {
    offset: 2,
    title: 'დღე 3 — ფუნქციები',
    goal: 'დაშალე ამოხსნა ფუნქციებად და შეწყვიტე კოდის გამეორება.',
    topics: ['ფუნქციები'],
    targetStudyMinutes: 90,
    targetProblems: 3,
    tasks: [
      { text: 'ფუნქციები — პარამეტრები, დაბრუნებული მნიშვნელობა, ხილვადობა', estimatedMinutes: 45, topic: 'ფუნქციები' },
      { text: 'გადაცემა მნიშვნელობით vs მისამართით — დაწერე ორივე და შეადარე', estimatedMinutes: 30, topic: 'ფუნქციები' },
      { text: 'ამოხსენი 3 ამოცანა, თითოეულში მინიმუმ ერთი დამხმარე ფუნქციით', estimatedMinutes: 60 },
      { text: 'გადახედე გუშინდელ შეცდომებს', estimatedMinutes: 15 },
      { text: 'დაწერე დღის ჩანაწერები', estimatedMinutes: 10 },
    ],
  },
  {
    offset: 3,
    title: 'დღე 4 — მასივები და ვექტორი',
    goal: 'ისწავლე მიმდევრობების შენახვა და დამუშავება ინდექსის შეცდომების გარეშე.',
    topics: ['მასივები', 'ვექტორი'],
    targetStudyMinutes: 120,
    targetProblems: 4,
    tasks: [
      { text: 'მასივები — ერთ- და ორგანზომილებიანი, საზღვრები, ინიციალიზაცია', estimatedMinutes: 45, topic: 'მასივები' },
      { text: 'ვექტორი — push_back, size, resize, გადარჩევა, 2D ვექტორები', estimatedMinutes: 45, topic: 'ვექტორი' },
      { text: 'ამოხსენი 4 ამოცანა მასივებსა და ვექტორებზე', estimatedMinutes: 75 },
      { text: 'ჩაწერე ყოველი ინდექსის შეცდომა შეცდომების ჟურნალში', estimatedMinutes: 10 },
      { text: 'დაწერე დღის ჩანაწერები', estimatedMinutes: 10 },
    ],
    notes: 'ერთით აცდენა ამ კვირის ყველაზე ხშირი შეცდომაა. ჩაიწერე ყოველი მათგანი.',
  },
  {
    offset: 4,
    title: 'დღე 5 — სტრიქონები და წყვილები',
    goal: 'ისწავლე ტექსტთან და წყვილ მონაცემებთან თავისუფლად მუშაობა.',
    topics: ['სტრიქონები', 'წყვილი (pair)'],
    targetStudyMinutes: 100,
    targetProblems: 3,
    tasks: [
      { text: 'სტრიქონები — substr, find, შედარება, სიმბოლოებზე არითმეტიკა', estimatedMinutes: 45, topic: 'სტრიქონები' },
      { text: 'წყვილი — first/second, vector<pair>, დალაგება მეორეთი', estimatedMinutes: 30, topic: 'წყვილი (pair)' },
      { text: 'ამოხსენი 3 ამოცანა სტრიქონებსა და წყვილებზე', estimatedMinutes: 60 },
      { text: 'გადახედე ამ კვირის შეცდომებს', estimatedMinutes: 20 },
      { text: 'დაწერე დღის ჩანაწერები', estimatedMinutes: 10 },
    ],
  },
  {
    offset: 5,
    title: 'დღე 6 — STL, დალაგება და ტურნირი',
    goal: 'ისწავლე STL-ის გამოყენება მისი ხელახლა წერის ნაცვლად, შემდეგ კი შეამოწმე ყველაფერი დროის ზეწოლის ქვეშ.',
    topics: ['STL-ის საფუძვლები', 'დალაგება'],
    targetStudyMinutes: 120,
    targetProblems: 4,
    tasks: [
      { text: 'STL-ის საფუძვლები — sort, min/max, set, map, lower_bound', estimatedMinutes: 50, topic: 'STL-ის საფუძვლები' },
      { text: 'დალაგება — საკუთარი კომპარატორი, დალაგება მოსამზადებელ ნაბიჯად', estimatedMinutes: 30, topic: 'დალაგება' },
      { text: 'ჩაატარე 1-ლი კვირის სავარჯიშო ტურნირი (90 წუთი, 4 ამოცანა)', estimatedMinutes: 90 },
      { text: 'შეავსე ტურნირის განხილვა მაშინვე', estimatedMinutes: 20 },
    ],
    notes: 'მოეკიდე ტურნირს როგორც ნამდვილს: არანაირი განხილვა, არანაირი მინიშნება, ტელეფონი გვერდზე.',
  },
  {
    offset: 6,
    title: 'დღე 7 — სირთულე, გადარჩევა და მიმოხილვა',
    goal: 'ისწავლე მიდგომის შერჩევა შეზღუდვებიდან, შემდეგ კი გულახდილად შეაჯამე მთელი კვირა.',
    topics: ['დროითი სირთულე', 'სიმულაცია', 'სრული გადარჩევა (Brute Force)'],
    targetStudyMinutes: 120,
    targetProblems: 3,
    tasks: [
      { text: 'დროითი სირთულე — წაიკითხე შეზღუდვები, შეაფასე მოქმედებები, აირჩიე მიდგომა', estimatedMinutes: 45, topic: 'დროითი სირთულე' },
      { text: 'სიმულაცია და სრული გადარჩევა — ამოხსენი 3 ამოცანა', estimatedMinutes: 60 },
      { text: 'ამოხსენი ტურნირის ყველა ამოცანა, რომელიც ვერ ამოხსენი', estimatedMinutes: 45 },
      { text: 'დაწერე 1-ლი კვირის ანგარიში', estimatedMinutes: 30 },
      { text: 'დაისახე მიზნები მე-2 კვირისთვის', estimatedMinutes: 15 },
    ],
    notes: 'კვირის ანგარიში კვირის ყველაზე ღირებული 30 წუთია. იყავი კონკრეტული და გულახდილი.',
  },
];

export const WEEK_ONE_CONTEST = {
  name: '1-ლი კვირის სავარჯიშო ტურნირი',
  source: 'თვითორგანიზებული',
  durationMinutes: 90,
  /** Deliberately unnamed: you pick the problems when you sit down. */
  problems: [
    { label: 'A', hint: 'გასახურებელი: I/O და ციკლი' },
    { label: 'B', hint: 'პირობები ან მარტივი სიმულაცია' },
    { label: 'C', hint: 'მასივი / ვექტორი დალაგებით' },
    { label: 'D', hint: 'სრული გადარჩევა მცირე შეზღუდვით' },
  ],
  dayOffset: 5,
};
