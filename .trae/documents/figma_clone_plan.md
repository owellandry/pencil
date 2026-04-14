# Plan de Desarrollo: Clon Web de Figma (Mockup UI)

## Resumen
Planificación integral de una aplicación de diseño web estilo Figma, con capacidad de creación y exportación de diseños. La fase inicial se centrará exclusivamente en construir un mockup estático de la interfaz de usuario (UI) de alta calidad visual, utilizando React, Vite, Tailwind CSS y shadcn/ui.

## Análisis del Estado Actual
El proyecto se encuentra en fase inicial (espacio de trabajo vacío). Se requiere diseñar la arquitectura conceptual para la aplicación completa y proceder con la maquetación de la interfaz principal que incluye barras de herramientas, paneles de propiedades y el lienzo de trabajo.

## Arquitectura General (Planificación a futuro)
Para que la aplicación sea completamente funcional (creación, edición y exportación de diseños), se requerirá la siguiente arquitectura técnica en fases posteriores:
1. **Motor de Renderizado (Lienzo)**: HTML5 `<canvas>` o WebGL (mediante librerías como Fabric.js o Pixi.js) para renderizar vectores y formas con alto rendimiento.
2. **Gestión del Estado del Diseño**: Un árbol estructural (Node Tree) manejado con herramientas como Zustand o Redux para almacenar páginas, capas, grupos y sus propiedades (x, y, ancho, alto, color).
3. **Motor de Exportación**: Lógica para recorrer el árbol de nodos y generar archivos SVG nativos, o utilizar el API del Canvas para extraer imágenes en PNG/JPG de áreas específicas (Frames).
4. **Colaboración en Tiempo Real (Opcional)**: WebSockets integrados con CRDTs (ej. Yjs) para permitir que múltiples usuarios editen el mismo archivo sin conflictos.

## Cambios Propuestos (Fase 1: Mockup Estático)
De acuerdo a las decisiones tomadas, implementaremos una interfaz estática premium, con jerarquía visual clara y minimalista, inspirada en herramientas profesionales.

**1. Inicialización del Entorno**
- Crear el proyecto con Vite + React (TypeScript).
- Instalar y configurar Tailwind CSS.
- Configurar shadcn/ui e instalar componentes esenciales (botones, separadores, scroll-areas, tooltips).
- Añadir `lucide-react` para la iconografía.

**2. Maquetación del Layout Principal (`App.tsx`)**
La interfaz se dividirá en 5 zonas clave, utilizando un tema oscuro por defecto (Dark Mode):

- **Header (Barra Superior)**: 
  - Izquierda: Menú principal (ícono de Figma), título del archivo ("Sin título").
  - Centro: Herramientas contextuales (vacío o controles de documento).
  - Derecha: Avatares, controles de Zoom (25%), botón Play (Prototipo) y botón azul primario "Compartir".
- **Panel Izquierdo (Left Sidebar)**:
  - Ancho fijo (aprox. 240px).
  - Pestañas de "Páginas" y "Capas".
  - Lista de páginas (Page 1) y un árbol jerárquico simulado de capas.
- **Panel Derecho (Right Sidebar / Inspector)**:
  - Ancho fijo (aprox. 240px).
  - Pestañas superiores: "Diseño", "Prototipo".
  - Secciones colapsables: Página (color de fondo), Variables, Estilos, Exportar.
  - Entradas de texto simuladas para propiedades visuales (Hex, opacidad).
- **Lienzo (Canvas)**:
  - Área central expansiva (`flex-1`) con un color de fondo gris muy oscuro (ej. `#1e1e1e`).
  - Un elemento central que simule un "Frame" o mesa de trabajo en blanco.
- **Barra de Herramientas Flotante (Bottom/Center Toolbar)**:
  - Estilo "píldora" flotante en la parte inferior del lienzo.
  - Íconos de herramientas: Selección (Puntero), Frame, Formas (Rectángulo, Elipse), Pluma, Texto, Recursos y Comentarios.

## Suposiciones y Decisiones
- **Framework**: React + Vite (optimizado para SPAs y desarrollo rápido).
- **Interactividad**: UI puramente visual y estática en esta fase. Los botones e íconos estarán presentes pero no ejecutarán lógica compleja de dibujo.
- **Estilos**: Tailwind CSS + shadcn/ui. Se aplicarán los principios del *frontend-skill*: paleta de colores reducida, alto contraste, tipografía clara, y eliminación de bordes innecesarios (chrome mínimo) para que la herramienta se sienta como una app nativa.
- **Tema**: Dark Mode predominante (fondos `#1e1e1e` a `#2c2c2c`).

## Pasos de Verificación
1. Ejecutar el entorno de desarrollo local (`npm run dev`).
2. Comprobar que el layout mantiene su estructura sin romperse al redimensionar la ventana (uso correcto de flexbox y h-screen).
3. Verificar que la paleta de colores y la tipografía reflejan un producto premium (alineado con la imagen de referencia y las directrices de diseño).
4. Asegurar que los componentes de shadcn/ui se integran visualmente sin parecer "genéricos".