export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export const FAQ_CATEGORIES = ['All', 'Getting Started', 'Shipping', 'Makers', 'Returns'] as const;

export const faqItems: FaqItem[] = [
  {
    id: '1',
    question: 'What makes Wildenflower products unique?',
    answer: 'We make the tie-dye, the leather, the ink drawings and most of the jewelry ourselves in Northern Kentucky. The crystals, stone carvings and some gemstone bracelets are carved by craftspeople overseas.',
    category: 'Getting Started',
  },
  {
    // TODO(james): add onesie and long-sleeve measurements once their blanks are confirmed.
    id: '2',
    question: 'How do I know which size to choose?',
    answer: "Each tee listing shows the shirt's chest width and length. For onesies and long sleeves, email us and we'll help you pick a size.",
    category: 'Getting Started',
  },
  {
    id: '3',
    question: 'How long does shipping take?',
    answer: "Everything in the shop is made before it's listed, so it's ready to ship. You'll see each shipping option, its cost and its delivery time at checkout. For a custom order, contact us.",
    category: 'Shipping',
  },
  {
    id: '4',
    question: 'Do you ship internationally?',
    answer: 'We ship within the US only.',
    category: 'Shipping',
  },
  {
    id: '5',
    question: 'Who are your makers?',
    answer: "We're a family shop. James does most of the leatherwork, including custom pieces. Ashley and James dye the shirts and make the ink drawings. Ashley makes jewelry, and her dad Terry makes the rings and metal pendants.",
    category: 'Makers',
  },
  {
    id: '6',
    question: 'What is your return policy?',
    answer: '14-day returns on unworn pieces. Full details on Shipping & Returns.',
    category: 'Returns',
  },
  {
    id: '7',
    question: 'Can I exchange an item?',
    answer: 'Absolutely! We are happy to help with exchanges. Simply initiate a return and place a new order for the item you would like. If you need help choosing, our team is always available to assist.',
    category: 'Returns',
  },
];
