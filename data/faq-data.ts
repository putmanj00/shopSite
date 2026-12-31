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
    answer: 'We make the tie-dye, the leather, the ink drawings and most of the jewelry ourselves in Northern Kentucky.',
    category: 'Getting Started',
  },
  {
    // TODO(james): add youth, toddler, onesie, long-sleeve and dress measurements once their blanks are confirmed.
    id: '2',
    question: 'How do I know which size to choose?',
    answer: "Each adult tee listing shows the shirt's chest width and length. For youth and toddler tees, onesies, long sleeves and dresses, email us and we'll help you pick a size.",
    category: 'Getting Started',
  },
  {
    id: '3',
    question: 'How long does shipping take?',
    answer: "Orders ship within 1 to 2 business days (Monday to Friday, not holidays). If something comes up and we can't ship within 5 business days, we'll email you a new ship date, and you can cancel for a full refund. You'll see the shipping options and their exact price at checkout before you pay. For a custom order, contact us.",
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
    answer: "All sales are final. We don't take returns or exchanges for a change of mind, fit or color preference. We'll refund your order in full, including shipping, if it arrived damaged, we sent the wrong item, or it was lost in the mail. Email us within 7 days of delivery (within 14 days of the ship date for a lost package) with your order number and a photo of the item and packaging. If we ask you to send it back, we'll email you a prepaid label.",
    category: 'Returns',
  },
  {
    id: '7',
    question: 'Do you do exchanges?',
    answer: "No. We don't take returns or exchanges for a change of mind, fit or color preference. If we sent the wrong item, we'll refund your order in full, including shipping.",
    category: 'Returns',
  },
  {
    id: '8',
    question: 'Can I cancel my order?',
    answer: "Email us before your order ships and we'll cancel it with a full refund. Once it has shipped, it can't be cancelled.",
    category: 'Returns',
  },
];
