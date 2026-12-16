const TabSelector = <T extends string>({
    tab,
    tabMenu,
    setActiveTab,
    labelOf,
}: {
    tab: T;
    tabMenu: T[];
    setActiveTab: (tab: T) => void;
    /** Text shown for a tab; defaults to the tab value itself. */
    labelOf?: (tab: T) => string;
}) => {
    const tabMenuStle = 'text-[12px] rounded-full cursor-pointer shadow-md px-4 py-2'
    const activeStyle = 'text-white font-bold bg-black';
    const inactiveStyle = 'font-normal bg-[#EAEAEA]';

    return (
        <div className="tab-selector flex flex-wrap gap-2">
            {tabMenu.map((tabItem) => (
                <div key={tabItem} className={`${tabMenuStle} ${tab === tabItem ? activeStyle : inactiveStyle}`} onClick={() => setActiveTab(tabItem)}>{labelOf ? labelOf(tabItem) : tabItem}</div>
            ))}
        </div>
    )
}

export default TabSelector;
