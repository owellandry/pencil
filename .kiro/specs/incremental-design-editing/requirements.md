# Requirements Document

## Introduction

Este documento define los requisitos para mejorar el sistema de generación de diseños con AI mediante edición incremental por secciones. Actualmente, cuando se solicita editar una sección específica del diseño, el modelo AI reescribe el JSON completo en lugar de solo la sección modificada. La solución propuesta divide el diseño en múltiples JSONs independientes que se componen en un solo JSON final, permitiendo ediciones granulares y mejorando la eficiencia del proceso.

## Glossary

- **Design_System**: El sistema completo de generación y edición de diseños con AI
- **Design_Node**: Un nodo individual en el árbol de diseño (container, text, button, image, icon)
- **Design_Section**: Una sección lógica del diseño (Header, Hero, Features, Footer, etc.)
- **Section_JSON**: Representación JSON independiente de una sección específica del diseño
- **Composed_Design**: El diseño completo resultante de componer todos los Section_JSONs
- **AI_Model**: El modelo de OpenRouter que genera los diseños
- **Section_Prompt**: Prompt específico para generar o editar una sección individual
- **Section_Schema**: Esquema JSON que define la estructura de una sección
- **Design_Composer**: Componente que combina múltiples Section_JSONs en un Composed_Design
- **Section_Editor**: Interfaz para editar secciones individuales sin afectar otras
- **Section_Cache**: Sistema de almacenamiento temporal de secciones generadas

## Requirements

### Requirement 1: Generación de Diseño por Secciones

**User Story:** Como usuario, quiero que el AI genere el diseño en secciones independientes, para que cada parte del diseño sea manejable de forma separada.

#### Acceptance Criteria

1. WHEN el usuario solicita generar un diseño completo, THE Design_System SHALL generar cada Design_Section como un Section_JSON independiente
2. THE Design_System SHALL generar las secciones en el siguiente orden: Header Section, Hero Section, Primary Content Section, Secondary Content Section, Footer Section
3. FOR EACH Design_Section, THE AI_Model SHALL recibir un Section_Prompt específico que incluya el contexto de la sección y las restricciones de diseño
4. THE Design_System SHALL almacenar cada Section_JSON en el Section_Cache con un identificador único de sección
5. WHEN todas las secciones han sido generadas, THE Design_Composer SHALL combinar los Section_JSONs en un Composed_Design válido

### Requirement 2: Edición Incremental de Secciones

**User Story:** Como usuario, quiero editar una sección específica del diseño sin que se reescriba todo el JSON, para que las ediciones sean más rápidas y eficientes.

#### Acceptance Criteria

1. WHEN el usuario solicita editar una Design_Section específica, THE Section_Editor SHALL identificar el Section_JSON correspondiente
2. THE AI_Model SHALL recibir únicamente el Section_Prompt para la sección a editar, junto con el Section_JSON actual
3. THE AI_Model SHALL generar solo el Section_JSON modificado, preservando la estructura y formato de la sección
4. THE Design_System SHALL reemplazar el Section_JSON anterior con el nuevo en el Section_Cache
5. THE Design_Composer SHALL recomponer el Composed_Design utilizando el Section_JSON actualizado y las demás secciones sin cambios
6. THE Design_System SHALL preservar los IDs de nodos existentes en secciones no editadas

### Requirement 3: Esquema de Sección Estructurado

**User Story:** Como desarrollador, quiero que cada sección tenga un esquema JSON bien definido, para que el AI genere secciones consistentes y componibles.

#### Acceptance Criteria

1. THE Design_System SHALL definir un Section_Schema para cada tipo de Design_Section
2. EACH Section_Schema SHALL incluir los campos: sectionId, sectionType, sectionName, rootNode, metadata
3. THE rootNode field SHALL contener un Design_Node que representa la raíz de la sección
4. THE metadata field SHALL incluir información sobre dependencias de otras secciones y restricciones de composición
5. THE AI_Model SHALL generar Section_JSONs que cumplan con el Section_Schema correspondiente
6. THE Design_System SHALL validar cada Section_JSON contra su Section_Schema antes de almacenarlo

### Requirement 4: Composición de Diseño

**User Story:** Como usuario, quiero que las secciones individuales se combinen automáticamente en un diseño completo, para que pueda visualizar el resultado final.

#### Acceptance Criteria

1. THE Design_Composer SHALL combinar múltiples Section_JSONs en un único Composed_Design
2. THE Design_Composer SHALL crear un Design_Node raíz de tipo container que contenga todos los rootNodes de las secciones
3. THE Design_Composer SHALL preservar el orden de las secciones según la jerarquía definida (Header, Hero, Primary Content, Secondary Content, Footer)
4. THE Design_Composer SHALL resolver conflictos de IDs entre secciones añadiendo prefijos de sección cuando sea necesario
5. THE Design_Composer SHALL aplicar estilos de transición entre secciones (spacing, backgrounds) según las reglas de composición
6. WHEN una sección falta o es inválida, THE Design_Composer SHALL generar una sección placeholder o continuar sin ella según la configuración

### Requirement 5: Prompts Especializados por Sección

**User Story:** Como desarrollador, quiero que cada sección tenga prompts especializados, para que el AI genere contenido más relevante y de mayor calidad para cada parte del diseño.

#### Acceptance Criteria

1. THE Design_System SHALL mantener un Section_Prompt template para cada tipo de Design_Section
2. EACH Section_Prompt SHALL incluir: propósito de la sección, componentes esperados, restricciones de diseño, y ejemplos de estructura
3. THE Section_Prompt para Header Section SHALL especificar: navbar, logo, navigation links, y header actions
4. THE Section_Prompt para Hero Section SHALL especificar: headline, supporting text, CTA buttons, y hero media
5. THE Section_Prompt para Content Sections SHALL especificar: cards, grids, images, y text blocks según el tipo de contenido
6. THE Section_Prompt para Footer Section SHALL especificar: footer columns, links, y legal text
7. THE Design_System SHALL inyectar el contexto del usuario y preferencias de diseño en cada Section_Prompt

### Requirement 6: Streaming por Sección

**User Story:** Como usuario, quiero ver cada sección aparecer progresivamente mientras se genera, para que tenga feedback visual del progreso.

#### Acceptance Criteria

1. WHEN el Design_System genera múltiples secciones, THE Design_System SHALL usar streaming para cada Section_JSON
2. THE Design_System SHALL emitir eventos de progreso indicando qué sección se está generando actualmente
3. WHEN una sección completa su generación, THE Design_System SHALL emitir un evento con el Section_JSON completo
4. THE Design_Composer SHALL actualizar el Composed_Design incrementalmente conforme cada sección se completa
5. THE Design_System SHALL mostrar indicadores visuales de qué secciones están completas, en progreso, o pendientes
6. IF una sección falla durante la generación, THE Design_System SHALL continuar con las siguientes secciones y reportar el error

### Requirement 7: Caché y Persistencia de Secciones

**User Story:** Como usuario, quiero que las secciones generadas se guarden temporalmente, para que pueda revertir cambios o reutilizar secciones previas.

#### Acceptance Criteria

1. THE Section_Cache SHALL almacenar cada Section_JSON con un timestamp y version number
2. THE Section_Cache SHALL mantener un historial de las últimas 5 versiones de cada sección
3. WHEN el usuario solicita revertir una sección, THE Design_System SHALL recuperar la versión anterior del Section_Cache
4. THE Section_Cache SHALL persistir en localStorage o sessionStorage del navegador
5. THE Design_System SHALL limpiar versiones antiguas del Section_Cache después de 24 horas
6. THE Design_System SHALL permitir exportar e importar Section_JSONs individuales para reutilización

### Requirement 8: Mejora de Estructura de Diseño

**User Story:** Como usuario, quiero que el AI genere diseños con mejor estructura y jerarquía, para que los resultados sean más profesionales y coherentes.

#### Acceptance Criteria

1. THE AI_Model SHALL generar Design_Nodes con nombres semánticos que reflejen su propósito (ej: "Primary CTA Button", "Feature Card Grid")
2. THE Design_System SHALL validar que cada sección tenga al menos 2 niveles de anidación de containers
3. THE Design_System SHALL rechazar Section_JSONs que tengan más de 8 niveles de anidación
4. THE AI_Model SHALL usar patrones de composición consistentes (ej: Card = Container + Image Frame + Text Group + CTA)
5. THE Design_System SHALL aplicar reglas de espaciado consistente entre elementos hermanos dentro de una sección
6. THE Design_System SHALL validar que los className de Tailwind sean válidos y no contengan valores arbitrarios con brackets

### Requirement 9: Detección de Contexto de Edición

**User Story:** Como usuario, quiero que el sistema detecte automáticamente qué sección quiero editar, para que no tenga que especificarla manualmente.

#### Acceptance Criteria

1. WHEN el usuario selecciona un Design_Node en el canvas, THE Design_System SHALL identificar a qué Design_Section pertenece
2. WHEN el usuario solicita una edición mediante prompt, THE Design_System SHALL analizar el prompt para determinar qué sección debe editarse
3. IF el prompt menciona elementos específicos (ej: "navbar", "hero", "footer"), THE Design_System SHALL mapear estos términos a la Design_Section correspondiente
4. IF el prompt es ambiguo, THE Design_System SHALL solicitar al usuario que especifique la sección
5. THE Design_System SHALL mostrar visualmente qué sección está siendo editada mediante highlighting en el canvas
6. THE Design_System SHALL permitir al usuario cambiar manualmente la sección objetivo antes de confirmar la edición

### Requirement 10: Validación y Recuperación de Errores

**User Story:** Como usuario, quiero que el sistema maneje errores de generación de forma robusta, para que una sección fallida no bloquee todo el diseño.

#### Acceptance Criteria

1. WHEN el AI_Model genera un Section_JSON inválido, THE Design_System SHALL intentar reparar el JSON usando jsonrepair
2. IF la reparación falla, THE Design_System SHALL registrar el error y usar la versión anterior de la sección del Section_Cache
3. IF no existe versión anterior, THE Design_System SHALL generar una sección placeholder con mensaje de error
4. THE Design_System SHALL validar que cada Section_JSON tenga un rootNode válido antes de agregarlo al Composed_Design
5. THE Design_System SHALL validar que los Design_Nodes dentro de cada sección tengan tipos válidos (container, text, button, image, icon)
6. WHEN una validación falla, THE Design_System SHALL mostrar un mensaje de error específico indicando qué sección y qué validación falló

### Requirement 11: Parser y Serializer de Secciones

**User Story:** Como desarrollador, quiero parsers y serializers robustos para Section_JSONs, para que la conversión entre formatos sea confiable.

#### Acceptance Criteria

1. THE Design_System SHALL incluir un Section_Parser que convierta strings JSON en objetos Section_JSON validados
2. THE Design_System SHALL incluir un Section_Serializer que convierta objetos Section_JSON en strings JSON formateados
3. THE Section_Serializer SHALL formatear el JSON con indentación de 2 espacios para legibilidad
4. THE Section_Parser SHALL normalizar quotes, remover trailing commas, y reparar JSON malformado
5. FOR ALL Section_JSONs válidos, parsear y luego serializar y luego parsear SHALL producir un objeto equivalente (round-trip property)
6. THE Section_Parser SHALL validar que el JSON parseado cumpla con el Section_Schema antes de retornarlo
7. IF el parsing falla después de todos los intentos de reparación, THE Section_Parser SHALL retornar un error descriptivo con la posición del problema

### Requirement 12: API de Edición de Secciones

**User Story:** Como desarrollador, quiero una API clara para editar secciones, para que pueda integrar la funcionalidad en diferentes partes de la UI.

#### Acceptance Criteria

1. THE Design_System SHALL exponer una función editSection(sectionId, prompt) que edite una sección específica
2. THE Design_System SHALL exponer una función regenerateSection(sectionId) que regenere una sección desde cero
3. THE Design_System SHALL exponer una función getSectionHistory(sectionId) que retorne el historial de versiones
4. THE Design_System SHALL exponer una función revertSection(sectionId, version) que restaure una versión anterior
5. THE Design_System SHALL exponer una función exportSection(sectionId) que retorne el Section_JSON como string
6. THE Design_System SHALL exponer una función importSection(sectionJson) que importe y valide un Section_JSON
7. ALL API functions SHALL retornar Promises que resuelvan con el resultado o rechacen con errores descriptivos

