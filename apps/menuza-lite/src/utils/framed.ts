/** Whether this page is the phone preview in the owner's dashboard. Only SeptaMenu itself may frame its pages. */
export const isFramed = () => window.self !== window.top;
