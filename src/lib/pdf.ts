import { createRequire } from "module"
import path from "path"
import { renderToStream } from "@react-pdf/renderer"
import type { ReactElement } from "react"

const REACT_TRANSITIONAL_ELEMENT = Symbol.for("react.transitional.element")

// Load node_modules/react (React 18) dynamically so Next.js 16's internal
// React 19 alias in the react-server layer does not intercept it.
const appRequire = createRequire(path.join(process.cwd(), "package.json"))
const reactPkgName = "react"
const React18 = appRequire(reactPkgName) as typeof import("react")

function toReact18Element(node: unknown): unknown {
    if (Array.isArray(node)) {
        return node.map(toReact18Element)
    }

    if (node && typeof node === "object") {
        const el = node as {
            $$typeof?: symbol
            type?: unknown
            key?: string | null
            props?: Record<string, unknown>
        }

        if (el.$$typeof === REACT_TRANSITIONAL_ELEMENT) {
            const rawProps = el.props ? { ...el.props } : {}
            const hasChildren = rawProps.children !== undefined
            const convertedChildren = hasChildren
                ? toReact18Element(rawProps.children)
                : undefined
            delete rawProps.children

            if (el.key !== null && el.key !== undefined) {
                rawProps.key = el.key
            }

            let elementType = el.type
            if (
                typeof elementType === "function" &&
                !(elementType.prototype && elementType.prototype.isReactComponent)
            ) {
                const originalFn = elementType as (props: unknown) => unknown
                elementType = (props: unknown) => toReact18Element(originalFn(props))
            }

            if (!hasChildren) {
                return React18.createElement(elementType as React.ElementType, rawProps)
            }
            if (Array.isArray(convertedChildren)) {
                return React18.createElement(
                    elementType as React.ElementType,
                    rawProps,
                    ...(convertedChildren as React.ReactNode[])
                )
            }
            return React18.createElement(
                elementType as React.ElementType,
                rawProps,
                convertedChildren as React.ReactNode
            )
        }
    }

    return node
}

/**
 * Renders a @react-pdf/renderer JSX element to a Node Readable stream,
 * normalizing React 19 elements emitted by Next.js 16 App Router to React 18.
 */
export async function renderPdfToStream(element: ReactElement) {
    return renderToStream(toReact18Element(element) as ReactElement)
}
