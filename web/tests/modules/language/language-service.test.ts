import { categoriesOf, categoryName, DEFAULT_CATEGORIES } from 'modules/budget/budget-categories';
import { currencyName, currencyNamed } from 'modules/budget/budget-currencies';
import { chooseLanguage, currentLanguage, languageChoice, t } from 'modules/language/language-service';
import { describe, expect, it } from 'vitest';

describe('sentences', () => {
    it('fills in their slots and leaves unknown ones alone', () => {
        expect(t('stats.spentIn', { period: 'November' })).toBe('Spent in November');
        expect(t('stats.spentIn')).toBe('Spent in {period}');
    });

    it('follow the language picked', () => {
        chooseLanguage('fr');

        expect(currentLanguage()).toBe('fr');
        expect(languageChoice()).toBe('fr');
        expect(t('navigation.settings')).toBe('Réglages');
        expect(t('account.created', { date: '12 oct. 2026' })).toBe('Créée le 12 oct. 2026');
    });
});

describe('categories', () => {
    it('take their look from the catalogue and keep their stored limit', () => {
        const stored = [{ id: 'selfcare', name: 'Selfcare', symbol: 'dumbbell', colorHex: 0x000000, monthlyLimit: 55 }, { id: 'pets', name: 'Pets', symbol: 'pawprint', colorHex: 0x123456, monthlyLimit: 20 }];
        const shipped = DEFAULT_CATEGORIES.find((category) => category.id === 'selfcare');

        const offered = categoriesOf(stored);

        expect(offered.find((category) => category.id === 'selfcare')).toEqual({ ...shipped, monthlyLimit: 55 });
        expect(offered.at(-1)).toEqual(stored[1]);
    });

    it('bring in the categories shipped after the budget was stored, with no limit', () => {
        const stored = [{ id: 'groceries', name: 'Groceries', symbol: 'cart', colorHex: 0x3ecf8e, monthlyLimit: 180 }];
        const offered = categoriesOf(stored);

        expect(offered.map((category) => category.id)).toEqual(DEFAULT_CATEGORIES.map((category) => category.id));
        expect(offered.find((category) => category.id === 'groceries')?.monthlyLimit).toBe(180);
        expect(offered.find((category) => category.id === 'telecom')?.monthlyLimit).toBe(0);
    });

    it('are named in the page language by id, and by their stored name otherwise', () => {
        chooseLanguage('fr');

        expect(categoryName({ id: 'selfcare', name: 'Selfcare', symbol: 'cross.case', colorHex: 0, monthlyLimit: 0 })).toBe('Bien-être');
        expect(categoryName({ id: 'administrative', name: 'Miscellaneous', symbol: 'ellipsis', colorHex: 0, monthlyLimit: 0 })).toBe('Divers');
        expect(categoryName({ id: 'telecom', name: 'Telecom', symbol: 'wifi', colorHex: 0, monthlyLimit: 0 })).toBe('Télécom');
        expect(categoryName({ id: 'pets', name: 'Pets', symbol: 'pawprint', colorHex: 0, monthlyLimit: 0 })).toBe('Pets');
        expect(currencyName(currencyNamed('USD'))).toBe('Dollar américain');
    });
});
