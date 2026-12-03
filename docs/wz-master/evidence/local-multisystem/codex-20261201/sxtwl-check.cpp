#include <iostream>
#include <memory>
#include "sxtwl.h"

int main() {
    std::string id;
    int year, month, date, hour;
    while (std::cin >> id >> year >> month >> date >> hour) {
        std::unique_ptr<Day> day(sxtwl::fromSolar(year, month, date));
        auto gz = {day->getYearGZ(false), day->getMonthGZ(), day->getDayGZ(), day->getHourGZ(hour)};
        std::cout << id;
        for (const auto& pair : gz) std::cout << ' ' << unsigned(pair.tg) << ' ' << unsigned(pair.dz);
        std::cout << ' ' << day->getLunarYear() << ' ' << unsigned(day->getLunarMonth())
                  << ' ' << unsigned(day->getLunarDay()) << ' ' << day->isLunarLeap() << '\n';
    }
}
