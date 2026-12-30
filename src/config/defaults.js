export const DEFAULT_STAFF = [
  { id: 'A', nickname: 'A' },
  { id: 'B', nickname: 'B' },
  { id: 'C', nickname: 'C' },
];

export const DEFAULT_FARMERS = [
  '果農 1',
  '果農 2',
  '果農 3',
  '果農 4',
  '果農 5',
  '果農 6',
  '果農 7',
  '果農 8',
];

export const DEFAULT_CUSTOMERS = [];

export const DEFAULT_JUJUBE_GRADES = ['5.0', '4.5', '4.0', '3.5', '3.0', '2.5', '2.0', '大花', '小花'];

export const DEFAULT_FRUITS = [
  {
    id: 'jujube',
    name: '棗子',
    icon: '🍏',
    grades: DEFAULT_JUJUBE_GRADES,
    defaultPrices: {
      '5.0': { freshPrice: 1300, surplusPrice: 950 },
      '4.5': { freshPrice: 1100, surplusPrice: 800 },
      '4.0': { freshPrice: 900, surplusPrice: 650 },
      '3.5': { freshPrice: 750, surplusPrice: 550 },
      '3.0': { freshPrice: 600, surplusPrice: 420 },
      '2.5': { freshPrice: 450, surplusPrice: 320 },
      '2.0': { freshPrice: 350, surplusPrice: 250 },
      '大花': { freshPrice: 500, surplusPrice: 350 },
      '小花': { freshPrice: 300, surplusPrice: 200 },
    },
  },
];

export const DEFAULT_STORE_SETTINGS = {
  staff: DEFAULT_STAFF,
  farmers: DEFAULT_FARMERS,
  fruits: DEFAULT_FRUITS,
  customers: DEFAULT_CUSTOMERS,
};
