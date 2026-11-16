export type TemplateValue = string | number | boolean
export type TemplateDescription = string | { value?: string; kind?: string }

export interface TemplateAttribute {
  name: string;
  type?: string;
  docType?: string;
  description?: TemplateDescription;
  /** 存在此字段的属性不生成控制项或初始值。 */
  deprecated?: boolean | TemplateDescription | null;
  defaultValue?: TemplateValue | null;
  valueSet?: string;
  values?: { name: string; description?: TemplateDescription }[];
}

export interface ComponentSyntax {
  name: string;
  description?: TemplateDescription;
  attributes?: TemplateAttribute[];
  hasGeneralEvents?: boolean;
}

export type TemplateModel = { [name: string]: TemplateValue }

export interface TemplateChange {
  name: string;
  value: TemplateValue;
}

export interface TemplateControl {
  min?: number;
  max?: number;
  step?: number;
  live?: boolean;
}

export function isEditableAttribute(attribute: TemplateAttribute): boolean {
  return !attribute.name.startsWith('[event]') && !Object.keys(attribute).includes('deprecated')
}

export function createTemplateModel(syntax: ComponentSyntax): TemplateModel {
  const values: TemplateModel = {}
  for (const attribute of syntax.attributes ?? []) {
    if (!isEditableAttribute(attribute)) continue
    const type = attribute.docType ?? attribute.type ?? ''
    values[attribute.name] = attribute.defaultValue ?? attribute.values?.[0]?.name ??
      (type == 'boolean' ? false : (type == 'number' ? 0 : ''))
  }
  return values
}
