import type { CSSProperties } from 'react';
import { lookOf, type MenuStyle } from '../templates/looks';
import { MenuArt } from '../templates/MenuArt';
import type { Template } from '../templates/starters';
import '../styles/templates.css';
import { menuColours } from '../utils/colour';
import { FoodMark } from './FoodMark';

export const STYLE_NAMES: Record<MenuStyle, string> = { classic: 'Classic list', cards: 'Cards', photo: 'Photo tiles', elegant: 'Elegant', bold: 'Bold bands', compact: 'Compact board' };

/** A small picture of a menu in this template. Decoration: the name beside it says what it is. */
export function TemplatePicture({ template, large = false }: { template: Template; large?: boolean }) {
  const look = lookOf(template.id);
  if (!look) return null;
  const { theme, deep, wash } = menuColours(look.colour);
  const section = template.sections[0];
  return (
    <div className={`tp ${large ? 'tp-large' : ''}`} data-look={look.style} style={{ '--theme': theme, '--theme-deep': deep, '--theme-wash': wash } as CSSProperties} aria-hidden="true">
      <div className="tp-cover"><MenuArt template={template.id} /><b>{template.nameEn}</b><span lang="ta">{template.nameTa}</span></div>
      {section && (
        <div className="tp-body">
          <p className="tp-title"><span>{section.nameEn}</span></p>
          <ul>
            {section.dishes.slice(0, large ? 4 : look.style === 'photo' ? 2 : 3).map((dish) => (
              <li key={dish.nameEn}>
                <span className="tp-photo"><MenuArt template={template.id} /></span>
                <span className="tp-dish"><FoodMark type={dish.foodType} /><span>{dish.nameEn}{large && <small lang="ta">{dish.nameTa}</small>}</span></span>
                <i>₹</i>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
