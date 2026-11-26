export const InteractionManager = {
  runAfterInteractions: (task: () => any) => {
    const handle = setTimeout(task, 16);
    return {
      cancel: () => clearTimeout(handle),
    };
  },
};
