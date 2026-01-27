/**
 * Match
 *
 * Validador personalizado para verificar que dos campos coinciden
 */
import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

/**
 * Constraint personalizado que implementa la lógica de validación
 */
@ValidatorConstraint({ name: 'Match', async: false })
export class MatchConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    const [relatedPropertyName] = args.constraints as [string];

    // Verificar que el constraint sea un string válido
    if (typeof relatedPropertyName !== 'string') {
      return false;
    }

    // Obtener el valor de la propiedad relacionada de forma segura
    const relatedValue = this.getPropertyValue(args.object, relatedPropertyName);

    // Comparar valores
    return value === relatedValue;
  }

  defaultMessage(args: ValidationArguments): string {
    const [relatedPropertyName] = args.constraints as [string];
    return `${args.property} debe coincidir con ${relatedPropertyName}`;
  }

  /**
   * Obtiene el valor de una propiedad de un objeto de forma segura
   */
  private getPropertyValue(obj: object, propertyName: string): unknown {
    if (propertyName in obj) {
      return (obj as Record<string, unknown>)[propertyName];
    }
    return undefined;
  }
}

/**
 * Decorador Match
 *
 * @param property - Nombre de la propiedad con la que se debe comparar
 * @param validationOptions - Opciones de validación (mensaje pesonalizado, etc.)
 * @returns - PropertyDecorator
 */
export function Match(property: string, validationOptions?: ValidationOptions): PropertyDecorator {
  return function (object: object, propertyName: string | symbol): void {
    registerDecorator({
      name: 'match',
      target: object.constructor,
      propertyName: propertyName as string,
      constraints: [property],
      options: validationOptions,
      validator: MatchConstraint,
    });
  };
}
