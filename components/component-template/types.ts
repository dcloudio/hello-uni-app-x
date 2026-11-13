export type TemplateValue = string | number | boolean
export type TemplateDescription = string | { value?: string; kind?: string }

export interface TemplateAttribute {
  name: string;
  type?: string;
  docType?: string;
  description?: TemplateDescription;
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

export function createTemplateModel(syntax: ComponentSyntax): TemplateModel {
  const values: TemplateModel = {}
  for (const attribute of syntax.attributes ?? []) {
    if (attribute.name.startsWith('[event]')) continue
    const type = attribute.docType ?? attribute.type ?? ''
    values[attribute.name] = attribute.defaultValue ?? (type == 'boolean' ? false : (type == 'number' ? 0 : ''))
  }
  return values
}
